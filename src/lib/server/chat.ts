import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  apiRequirePermission,
  checkPermissions,
  getCurrentStaff,
  type Action,
  type CurrentStaff,
  type Resource,
  type Role,
} from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { encodeRef, humanize, parseBody } from '@/lib/chat-markup';
import type {
  ChatConversation,
  ChatLink,
  ChatLinkInput,
  ChatLinkType,
  ChatMember,
  ChatMessage,
  ChatMessageKind,
} from '@/lib/types/chat';

export const MAX_BODY = 4000;
export const MAX_LINKS = 10;
/** Attached plus inline-referenced records in one message. */
export const MAX_TOTAL_LINKS = 25;

/** Union of link lists, without duplicates, in order. */
export function mergeLinks(...lists: ChatLinkInput[][]): ChatLinkInput[] {
  const seen = new Map<string, ChatLinkInput>();
  for (const list of lists) {
    for (const l of list) seen.set(`${l.entityType}:${l.entityId}`, l);
  }
  return [...seen.values()];
}
export const MAX_GROUP_TITLE = 100;

export const LINK_TYPES: ChatLinkType[] = [
  'client',
  'business',
  'task',
  'activity',
  'appointment',
];

/** Which permission a viewer needs to see each kind of linked record. */
const LINK_RESOURCE: Record<ChatLinkType, Resource> = {
  client: 'client',
  business: 'business',
  task: 'task',
  activity: 'note',
  appointment: 'appointment',
};

export const linkSchema = z.object({
  entityType: z.enum(['client', 'business', 'task', 'activity', 'appointment']),
  entityId: z.number().int().positive(),
});

export const linksSchema = z.array(linkSchema).max(MAX_LINKS).default([]);

export type ChatAuth =
  | { ok: true; me: CurrentStaff; role: Role }
  | { ok: false; response: NextResponse };

/**
 * Checks the chat permission and resolves the caller's Staff row. Only active
 * staff can chat.
 */
export async function requireChat(actions: Action[]): Promise<ChatAuth> {
  const auth = await apiRequirePermission({ chat: actions });
  if (!auth.ok) return auth;
  const me = await getCurrentStaff(auth.session);
  if (!me || !isActiveStatus(me.status)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Forbidden', message: 'Chat is not available for this user' },
        { status: 403 },
      ),
    };
  }
  return { ok: true, me, role: auth.role };
}

/**
 * Logs a chat route failure without the error's details or hint, which can
 * contain row values such as message text.
 */
export function logChatError(operation: string, error: unknown) {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;
  console.error(`Chat: ${operation} failed`, code ? { code } : '');
}

export const notFound = () =>
  NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

/**
 * Maps errors raised by the chat_* functions: P0002 (not a member, or not
 * your message) to 404, 22023 (wrong conversation kind) to 400. Returns null
 * for anything else, which the caller rethrows.
 */
export function chatRpcError(
  error: { code?: string } | null,
  notFoundResponse: () => NextResponse = notFound,
): NextResponse | null {
  if (error?.code === 'P0002') return notFoundResponse();
  if (error?.code === '22023') {
    return badRequest('Not allowed for this conversation');
  }
  if (error?.code === 'CH001') {
    return NextResponse.json(
      { error: 'Messages can only be edited for 15 minutes' },
      { status: 409 },
    );
  }
  if (error?.code === 'CH003') {
    return NextResponse.json(
      { error: 'This message key was already used' },
      { status: 409 },
    );
  }
  if (error?.code === 'CH002') {
    return NextResponse.json(
      { error: 'This person is no longer active' },
      { status: 409 },
    );
  }
  return null;
}

export function parseId(value: string): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function isActiveStatus(status: string | null | undefined) {
  return (status ?? '').toLowerCase() === 'active';
}

export function staffName(
  s: { firstName: string; lastName: string } | null | undefined,
) {
  return s ? `${s.firstName} ${s.lastName}`.trim() : null;
}

/**
 * The caller's active membership in a conversation, with the conversation.
 * Null when it doesn't exist or they aren't a member: routes answer 404 so
 * non-members can't tell whether a conversation exists.
 */
export async function getMembership(conversationId: number, staffId: number) {
  const { data, error } = await supabaseAdmin
    .from('ConversationMembers')
    .select(
      'id, lastReadMessageId, mutedAt, Conversations!inner(id, kind, title, createdAt, lastMessageAt)',
    )
    .eq('conversationId', conversationId)
    .eq('staffId', staffId)
    .is('leftAt', null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    lastReadMessageId: data.lastReadMessageId,
    muted: data.mutedAt != null,
    conversation: data.Conversations,
  };
}

/** Active staff among the given ids (with a login or not). */
export async function activeStaffIds(ids: number[]): Promise<Set<number>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await supabaseAdmin
    .from('Staff')
    .select('id, status')
    .in('id', ids);
  if (error) throw error;
  return new Set(
    (data ?? []).filter((s) => isActiveStatus(s.status)).map((s) => s.id),
  );
}

/** Current members of each conversation, sorted by name. */
export async function loadMembers(
  conversationIds: number[],
): Promise<Map<number, ChatMember[]>> {
  const result = new Map<number, ChatMember[]>();
  if (conversationIds.length === 0) return result;
  const { data, error } = await supabaseAdmin
    .from('ConversationMembers')
    .select(
      'conversationId, staffId, lastReadMessageId, Staff!ConversationMembers_staffId_fkey(firstName, lastName, status)',
    )
    .in('conversationId', conversationIds)
    .is('leftAt', null);
  if (error) throw error;
  for (const row of data ?? []) {
    const list = result.get(row.conversationId) ?? [];
    list.push({
      staffId: row.staffId,
      name: staffName(row.Staff) ?? 'Former staff',
      active: isActiveStatus(row.Staff?.status),
      lastReadMessageId: row.lastReadMessageId,
    });
    result.set(row.conversationId, list);
  }
  for (const list of result.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  return result;
}

export function conversationTitle(
  kind: string,
  groupTitle: string | null,
  members: ChatMember[],
  meId: number,
) {
  if (kind === 'group') return groupTitle || 'Group';
  const other = members.find((m) => m.staffId !== meId);
  return other?.name ?? 'Former staff';
}

type InboxRow = {
  conversation_id: number;
  kind: string;
  title: string | null;
  created_at: string;
  last_message_at: string | null;
  muted: boolean;
  last_read_message_id: number | null;
  unread_count: number;
  unread_mentions: number;
  last_message_id: number | null;
  last_message_kind: string | null;
  last_message_body: string | null;
  last_message_sender_staff_id: number | null;
  last_message_deleted: boolean | null;
  last_message_mentions: number[] | null;
};

/** The caller's conversations, newest activity first. */
export async function loadInbox(
  meId: number,
  role: Role,
): Promise<ChatConversation[]> {
  const { data, error } = await supabaseAdmin.rpc('chat_inbox', {
    p_staff_id: meId,
  });
  if (error) throw error;
  const rows = (data ?? []) as InboxRow[];
  // Records referenced in previews, shown with their current title (or
  // "Unavailable"), never the label the sender typed.
  const previewLinks = await resolveLinks(
    rows.flatMap((r) => (r.last_message_body ? recordRefs(r.last_message_body) : [])),
    role,
  );
  const members = await loadMembers(rows.map((r) => r.conversation_id));

  // Senders of last messages may have left the conversation.
  const names = new Map<number, string>();
  for (const list of members.values()) {
    for (const m of list) names.set(m.staffId, m.name);
  }
  const missing = [
    ...new Set(
      rows
        .map((r) => r.last_message_sender_staff_id)
        .filter((id): id is number => id != null && !names.has(id)),
    ),
  ];
  if (missing.length > 0) {
    const { data: staff, error: staffError } = await supabaseAdmin
      .from('Staff')
      .select('id, firstName, lastName')
      .in('id', missing);
    if (staffError) throw staffError;
    for (const s of staff ?? []) names.set(s.id, staffName(s) ?? '');
  }

  return rows.map((r) => {
    const list = members.get(r.conversation_id) ?? [];
    return {
      id: r.conversation_id,
      kind: r.kind as ChatConversation['kind'],
      title: conversationTitle(r.kind, r.title, list, meId),
      groupTitle: r.title,
      createdAt: r.created_at,
      lastMessageAt: r.last_message_at,
      muted: r.muted,
      lastReadMessageId: r.last_read_message_id,
      unreadCount: r.unread_count,
      unreadMentions: r.unread_mentions,
      lastMessage:
        r.last_message_id == null
          ? null
          : {
              id: r.last_message_id,
              kind: (r.last_message_kind ?? 'message') as ChatMessageKind,
              senderStaffId: r.last_message_sender_staff_id,
              senderName:
                r.last_message_sender_staff_id == null
                  ? null
                  : (names.get(r.last_message_sender_staff_id) ?? null),
              // References show as "@Label", trimmed to a preview.
              preview:
                r.last_message_body == null
                  ? null
                  : humanize(redactBody(r.last_message_body, previewLinks)).slice(0, 200),
              deleted: !!r.last_message_deleted,
              mentionsMe: (r.last_message_mentions ?? []).includes(meId),
            },
      members: list,
    };
  });
}

const linkKey = (type: ChatLinkType, id: number) => `${type}:${id}`;

function unavailable(link: ChatLinkInput): ChatLink {
  return {
    ...link,
    available: false,
    title: 'Unavailable',
    subtitle: null,
    clientId: null,
    businessId: null,
    category: null,
  };
}

/**
 * Resolves links to display titles. Records the viewer can't read, or that
 * were deleted, come back as unavailable.
 */
export async function resolveLinks(
  links: ChatLinkInput[],
  role: Role,
): Promise<Map<string, ChatLink>> {
  const resolved = new Map<string, ChatLink>();
  const byType = new Map<ChatLinkType, number[]>();
  for (const l of links) {
    const ids = byType.get(l.entityType) ?? [];
    if (!ids.includes(l.entityId)) ids.push(l.entityId);
    byType.set(l.entityType, ids);
  }

  const put = (type: ChatLinkType, id: number, data: Omit<ChatLink, 'entityType' | 'entityId' | 'available'>) =>
    resolved.set(linkKey(type, id), {
      entityType: type,
      entityId: id,
      available: true,
      ...data,
    });

  await Promise.all(
    [...byType].map(async ([type, ids]) => {
      if (!checkPermissions(role, { [LINK_RESOURCE[type]]: ['read'] })) return;

      if (type === 'client') {
        const { data, error } = await supabaseAdmin
          .from('Clients')
          .select('id, firstName, lastName')
          .in('id', ids);
        if (error) throw error;
        for (const r of data ?? []) {
          put(type, r.id, {
            title: `${r.firstName} ${r.lastName}`.trim() || 'Client',
            subtitle: null,
            clientId: r.id,
            businessId: null,
            category: null,
          });
        }
      } else if (type === 'business') {
        const { data, error } = await supabaseAdmin
          .from('Businesses')
          .select('id, name, ClientBusiness(clientId)')
          .in('id', ids);
        if (error) throw error;
        for (const r of data ?? []) {
          put(type, r.id, {
            title: r.name || 'Business',
            subtitle: null,
            clientId: r.ClientBusiness?.[0]?.clientId ?? null,
            businessId: r.id,
            category: null,
          });
        }
      } else if (type === 'task') {
        const { data, error } = await supabaseAdmin
          .from('Tasks')
          .select('id, title, status, clientId, businessId')
          .in('id', ids);
        if (error) throw error;
        for (const r of data ?? []) {
          put(type, r.id, {
            title: r.title || 'Work item',
            subtitle: r.status,
            clientId: r.clientId,
            businessId: r.businessId,
            category: null,
          });
        }
      } else if (type === 'activity') {
        const { data, error } = await supabaseAdmin
          .from('Activities')
          .select('id, title, category, occurredAt, clientId, businessId')
          .in('id', ids);
        if (error) throw error;
        for (const r of data ?? []) {
          put(type, r.id, {
            title: r.title || 'Activity',
            subtitle: r.occurredAt,
            clientId: r.clientId,
            businessId: r.businessId,
            category: r.category,
          });
        }
      } else if (type === 'appointment') {
        const { data, error } = await supabaseAdmin
          .from('Appointments')
          .select('id, squareId, service, startAt, clientId')
          .in('id', ids);
        if (error) throw error;
        for (const r of data ?? []) {
          put(type, r.id, {
            title: r.service || 'Appointment',
            subtitle: r.startAt,
            clientId: r.clientId,
            businessId: null,
            category: null,
            pageId: r.squareId || String(r.id),
          });
        }
      }
    }),
  );

  for (const l of links) {
    const key = linkKey(l.entityType, l.entityId);
    if (!resolved.has(key)) resolved.set(key, unavailable(l));
  }
  return resolved;
}

export const MESSAGE_SELECT =
  'id, conversationId, kind, senderStaffId, body, createdAt, editedAt, deletedAt, Staff(firstName, lastName), ChatMessageLinks(entityType, entityId, source)';

type MessageRow = {
  id: number;
  conversationId: number;
  kind: string;
  senderStaffId: number | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  Staff: { firstName: string; lastName: string } | null;
  ChatMessageLinks:
    | { entityType: string; entityId: number; source?: string }[]
    | null;
};

/**
 * A page of messages (newest first), read with the membership check in the
 * same statement. Empty when the caller isn't an active member.
 */
export async function loadMessagesPage(
  conversationId: number,
  meId: number,
  before: number | null,
  limit: number,
): Promise<MessageRow[]> {
  const { data, error } = await supabaseAdmin.rpc('chat_messages_page', {
    p_conversation_id: conversationId,
    p_staff_id: meId,
    p_before: before,
    p_limit: limit,
  });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    conversationId: r.conversationId,
    kind: r.kind,
    senderStaffId: r.senderStaffId,
    body: r.body,
    createdAt: r.createdAt,
    editedAt: r.editedAt,
    deletedAt: r.deletedAt,
    Staff:
      r.senderFirstName != null
        ? { firstName: r.senderFirstName, lastName: r.senderLastName ?? '' }
        : null,
    ChatMessageLinks: (r.links ?? []) as {
      entityType: string;
      entityId: number;
      source?: string;
    }[],
  }));
}

/** Maps message rows, resolving every link in one pass. */
export async function mapMessages(
  rows: MessageRow[],
  role: Role,
): Promise<ChatMessage[]> {
  const allLinks = rows.flatMap((r) =>
    r.deletedAt
      ? []
      : [
          ...(r.ChatMessageLinks ?? []).map((l) => ({
            entityType: l.entityType as ChatLinkType,
            entityId: l.entityId,
          })),
          ...recordRefs(r.body),
        ],
  );
  const resolved = await resolveLinks(allLinks, role);

  return rows.map((r) => {
    const deleted = r.deletedAt != null;
    return {
      id: r.id,
      conversationId: r.conversationId,
      kind: r.kind as ChatMessageKind,
      senderStaffId: r.senderStaffId,
      senderName:
        r.senderStaffId == null ? null : (staffName(r.Staff) ?? 'Former staff'),
      body: deleted ? '' : redactBody(r.body, resolved),
      createdAt: r.createdAt,
      editedAt: r.editedAt,
      deleted,
      links: deleted
        ? []
        : (r.ChatMessageLinks ?? []).map((l) => ({
            ...resolved.get(linkKey(l.entityType as ChatLinkType, l.entityId))!,
            source: l.source === 'inline' ? ('inline' as const) : ('attached' as const),
          })),
    };
  });
}

export async function loadMessage(
  messageId: number,
  role: Role,
): Promise<ChatMessage | null> {
  const { data, error } = await supabaseAdmin
    .from('ChatMessages')
    .select(MESSAGE_SELECT)
    .eq('id', messageId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [message] = await mapMessages([data as MessageRow], role);
  return message;
}

/** One conversation as the caller sees it (same shape as an inbox entry). */
export async function loadConversation(
  conversationId: number,
  meId: number,
  role: Role,
): Promise<ChatConversation | null> {
  const inbox = await loadInbox(meId, role);
  return inbox.find((c) => c.id === conversationId) ?? null;
}

// @ references --------------------------------------------------------------

const REF_LABEL_MAX = 60;

function shortLabel(text: string) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > REF_LABEL_MAX ? `${t.slice(0, REF_LABEL_MAX - 1)}…` : t;
}

/** Record references (not people) in a message body. */
export function recordRefs(body: string): ChatLinkInput[] {
  return parseBody(body).flatMap((seg) =>
    seg.kind === 'ref' && seg.type !== 'staff'
      ? [{ entityType: seg.type, entityId: seg.id }]
      : [],
  );
}

/**
 * Rewrites record references with the viewer's current titles: "Unavailable"
 * for records they can't see (or that are gone). People keep the name checked
 * when the message was sent.
 */
export function redactBody(body: string, resolved: Map<string, ChatLink>) {
  return parseBody(body)
    .map((seg) => {
      if (seg.kind === 'text') return seg.text;
      if (seg.type === 'staff') return encodeRef(seg);
      const link = resolved.get(linkKey(seg.type, seg.id));
      const label = link?.available ? shortLabel(link.title) : 'Unavailable';
      return encodeRef({ ...seg, label });
    })
    .join('');
}

export type CanonicalBody =
  | {
      ok: true;
      body: string;
      inlineLinks: ChatLinkInput[];
      mentions: number[];
    }
  | { ok: false; error: string };

/**
 * Checks every @ reference before a message is stored. People must be
 * current members of the conversation and get their real name; anyone else
 * becomes plain text. Records must exist and be readable by the sender, and
 * get their real title. So a reference can never show one name and point to
 * someone or something else.
 */
export async function canonicalizeBody(
  body: string,
  conversationId: number,
  role: Role,
): Promise<CanonicalBody> {
  const segments = parseBody(body);
  if (!segments.some((s) => s.kind === 'ref')) {
    return { ok: true, body, inlineLinks: [], mentions: [] };
  }

  const members = await loadMembers([conversationId]);
  const memberNames = new Map(
    (members.get(conversationId) ?? []).map((m) => [m.staffId, m.name]),
  );
  const inlineLinks = recordRefs(body);
  const resolved = await resolveLinks(inlineLinks, role);
  if (inlineLinks.some((l) => !resolved.get(linkKey(l.entityType, l.entityId))?.available)) {
    return { ok: false, error: 'One of the referenced records is unavailable' };
  }

  const mentions = new Set<number>();
  const out = segments
    .map((seg) => {
      if (seg.kind === 'text') return seg.text;
      if (seg.type === 'staff') {
        const name = memberNames.get(seg.id);
        if (!name) return `@${seg.label}`;
        mentions.add(seg.id);
        return encodeRef({ ...seg, label: name });
      }
      const link = resolved.get(linkKey(seg.type, seg.id))!;
      return encodeRef({ ...seg, label: shortLabel(link.title) });
    })
    .join('');

  return {
    ok: true,
    body: out,
    inlineLinks: mergeLinks(inlineLinks),
    mentions: [...mentions],
  };
}
