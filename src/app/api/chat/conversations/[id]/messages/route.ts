import { NextResponse } from 'next/server';
import { z } from 'zod';
import { exceedsLinkLimit } from '@/lib/chat-markup';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  MAX_BODY,
  canonicalizeBody,
  mergeLinks,
  badRequest,
  chatRpcError,
  getMembership,
  linksSchema,
  loadMessage,
  loadMessagesPage,
  logChatError,
  mapMessages,
  notFound,
  parseId,
  requireChat,
  resolveLinks,
} from '@/lib/server/chat';

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/chat/conversations/[id]/messages?before=<messageId>&limit=50
 * Newest page first; each page is returned oldest first.
 */
export async function GET(request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['read']);
    if (!auth.ok) return auth.response;

    const id = parseId((await params).id);
    if (!id) return notFound();
    if (!(await getMembership(id, auth.me.id))) return notFound();

    const { searchParams } = new URL(request.url);
    const beforeParam = searchParams.get('before');
    const before = beforeParam ? parseId(beforeParam) : null;
    if (beforeParam && !before) return badRequest('Invalid before');
    const limit = Math.min(
      Math.max(parseInt(searchParams.get('limit') || '50') || 50, 1),
      100,
    );

    const rows = await loadMessagesPage(id, auth.me.id, before, limit + 1);
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).reverse();
    const messages = await mapMessages(page, auth.role);
    return NextResponse.json({ messages, hasMore });
  } catch (error) {
    logChatError('load messages', error);
    return NextResponse.json(
      { error: 'Failed to load messages' },
      { status: 500 },
    );
  }
}

const sendSchema = z.object({
  body: z.string().max(MAX_BODY),
  links: linksSchema,
  /** Sent again on retry, so a retried send never duplicates the message. */
  clientKey: z.string().uuid().optional(),
});

/** POST /api/chat/conversations/[id]/messages { body, links? } */
export async function POST(request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;
    const { me, role } = auth;

    const id = parseId((await params).id);
    if (!id) return notFound();
    if (!(await getMembership(id, me.id))) return notFound();

    const parsed = sendSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest('Invalid message');
    const attached = mergeLinks(parsed.data.links);
    // @ references: people must be members (they become mentions), records
    // must be readable; both get their real names.
    const canonical = await canonicalizeBody(parsed.data.body.trim(), id, role);
    if (!canonical.ok) return badRequest(canonical.error);
    const body = canonical.body;
    if (!body && attached.length === 0) return badRequest('Message is empty');
    if (body.length > MAX_BODY) return badRequest('Message is too long');
    if (exceedsLinkLimit(attached.length, canonical.inlineLinks.length)) {
      return badRequest('Too many linked records in one message');
    }

    // Only attach records that exist and the sender can read.
    if (attached.length > 0) {
      const resolved = await resolveLinks(attached, role);
      if ([...resolved.values()].some((l) => !l.available)) {
        return badRequest('One of the linked records is unavailable');
      }
    }
    const links = [
      ...attached.map((l) => ({ ...l, source: 'attached' })),
      ...canonical.inlineLinks.map((l) => ({ ...l, source: 'inline' })),
    ];

    const { data: messageId, error } = await supabaseAdmin.rpc(
      'chat_send_message',
      {
        p_conversation_id: id,
        p_staff_id: me.id,
        p_body: body,
        p_links: links,
        p_client_key: parsed.data.clientKey ?? null,
        p_mentions: canonical.mentions,
      },
    );
    if (error) {
      const handled = chatRpcError(error);
      if (handled) return handled;
      throw error;
    }

    // The message is saved (and marked read) at this point. If reloading it
    // fails, still answer 201 so the client doesn't resend it.
    const message = await loadMessage(messageId, role).catch((error) => {
      logChatError('reload sent message', error);
      return null;
    });
    return NextResponse.json({ message, messageId }, { status: 201 });
  } catch (error) {
    logChatError('send message', error);
    return NextResponse.json(
      { error: 'Failed to send message' },
      { status: 500 },
    );
  }
}
