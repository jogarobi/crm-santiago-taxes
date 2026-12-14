'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarIcon,
  CheckCheckIcon,
  Loader2,
  MoreHorizontalIcon,
  PencilIcon,
  RotateCwIcon,
  StickyNoteIcon,
  Trash2Icon,
  UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  useConversation,
  useDeleteMessage,
  useEditMessage,
  useMarkRead,
  useMessages,
} from '@/hooks/use-chat';
import { useCurrentStaff } from '@/hooks/use-staff';
import type {
  ChatConversation,
  ChatLink,
  ChatMessage,
} from '@/lib/types/chat';
import { cn } from '@/lib/utils';
import {
  Avatar,
  MessageText,
  canStillEdit,
  fmtDayLabel,
  fmtMessageTime,
  sameDay,
} from './chat-format';
import { ConversationMenu } from './ConversationMenu';
import { MentionComposer, MentionPicker, useMentionInput } from './MentionComposer';
import { parseBody, extractRefs, toEditable } from '@/lib/chat-markup';
import {
  markViewing,
  outboxStore,
  viewRecord,
  useOutbox,
  type OutgoingMessage,
} from './chat-state';

/** Messages from one sender within this gap are grouped together. */
const GROUP_GAP_MS = 5 * 60 * 1000;

/** A failed mark-read is retried after this long (no tight retry loop). */
const READ_RETRY_MS = 30_000;

/** Touch screens: Enter adds a new line and the send button sends. */
function isCoarsePointer() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches
  );
}

export function ChatThread({
  conversationId,
  onBack,
  onClose,
  onLinkClick,
  headerExtra,
  className,
  backOnlyOnMobile,
}: {
  conversationId: number;
  /** Shows a back arrow (phones, and the floating panel). */
  onBack?: () => void;
  /** Called when you leave the group. */
  onClose: () => void;
  /** Called before following a record link (e.g. to close a phone sheet). */
  onLinkClick?: () => void;
  headerExtra?: React.ReactNode;
  className?: string;
  /** Hide the back arrow on desktop (the /chat page shows the list beside it). */
  backOnlyOnMobile?: boolean;
}) {
  const { data: conversation, isLoading: inboxLoading } =
    useConversation(conversationId);
  const { data: me } = useCurrentStaff();
  const meId = me?.id;
  const messagesQuery = useMessages(conversationId);
  const markRead = useMarkRead();

  const messages = useMemo(
    () =>
      [...(messagesQuery.data?.pages ?? [])]
        .reverse()
        .flatMap((p) => p.messages),
    [messagesQuery.data],
  );

  // Whether the newest message is scrolled into view.
  const [atBottom, setAtBottom] = useState(true);

  // Only counts as "on screen" (no toast) when scrolled to the newest message.
  useEffect(() => {
    if (!atBottom) return;
    return markViewing(conversationId);
  }, [conversationId, atBottom]);

  // Mark read when the newest message is in view and the tab is visible.
  // Each message id is attempted once per READ_RETRY_MS, so a failing
  // request can't loop.
  const newestId = messages.length ? messages[messages.length - 1].id : null;
  const lastRead = conversation?.lastReadMessageId ?? null;
  const markReadRef = useRef(markRead.mutate);
  const attempted = useRef<{ id: number; at: number } | null>(null);
  useEffect(() => {
    markReadRef.current = markRead.mutate;
  }, [markRead.mutate]);
  useEffect(() => {
    if (!atBottom || newestId == null) return;
    if (lastRead != null && lastRead >= newestId) return;
    const mark = () => {
      if (document.visibilityState !== 'visible') return;
      const last = attempted.current;
      if (last && last.id >= newestId && Date.now() - last.at < READ_RETRY_MS) {
        return;
      }
      attempted.current = { id: newestId, at: Date.now() };
      markReadRef.current({ conversationId, messageId: newestId });
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [conversationId, newestId, lastRead, atBottom]);

  if (!conversation) {
    return (
      <div className={cn('flex min-h-0 flex-col', className)}>
        {onBack && (
          <div className='border-b px-2 py-2'>
            <Button variant='ghost' size='icon-sm' onClick={onBack} aria-label='Back'>
              <ArrowLeftIcon />
            </Button>
          </div>
        )}
        <div className='flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground'>
          {inboxLoading ? (
            <Loader2 className='size-5 animate-spin' />
          ) : (
            'This conversation isn’t available.'
          )}
        </div>
      </div>
    );
  }

  const others = conversation.members.filter((m) => m.staffId !== meId);
  const readOnly =
    conversation.kind === 'direct' && others.some((m) => !m.active);
  const subtitle =
    conversation.kind === 'group'
      ? conversation.members.map((m) => (m.staffId === meId ? 'You' : m.name.split(' ')[0])).join(', ')
      : readOnly
        ? 'No longer active'
        : null;

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className='flex items-center gap-2 border-b px-2 py-2'>
        {onBack && (
          <Button
            variant='ghost'
            size='icon-sm'
            onClick={onBack}
            aria-label='Back to conversations'
            className={cn(backOnlyOnMobile && 'md:hidden')}
          >
            <ArrowLeftIcon />
          </Button>
        )}
        <Avatar
          name={conversation.title}
          group={conversation.kind === 'group'}
          className='size-8'
        />
        <div className='min-w-0 flex-1'>
          <p className='truncate text-sm font-semibold'>{conversation.title}</p>
          {subtitle && (
            <p className='truncate text-xs text-muted-foreground'>{subtitle}</p>
          )}
        </div>
        <ConversationMenu conversation={conversation} meId={meId} onLeft={onClose} />
        {headerExtra}
      </div>

      <MessageList
        conversation={conversation}
        messages={messages}
        meId={meId}
        loading={messagesQuery.isLoading}
        error={messagesQuery.isError}
        hasOlder={!!messagesQuery.hasNextPage}
        loadingOlder={messagesQuery.isFetchingNextPage}
        onLoadOlder={() => messagesQuery.fetchNextPage()}
        onLinkClick={onLinkClick}
        onAtBottomChange={setAtBottom}
      />

      {readOnly ? (
        <p className='border-t px-4 py-3 text-center text-sm text-muted-foreground'>
          {others[0]?.name ?? 'This person'} is no longer active. You can read
          this chat but not reply.
        </p>
      ) : (
        <MentionComposer
          members={conversation.members}
          meId={meId}
          onSend={(body, attachments) =>
            outboxStore.enqueue(conversationId, body, attachments)
          }
        />
      )}
    </div>
  );
}

function MessageList({
  conversation,
  messages,
  meId,
  loading,
  error,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  onLinkClick,
  onAtBottomChange,
}: {
  conversation: ChatConversation;
  messages: ChatMessage[];
  meId: number | undefined;
  loading: boolean;
  error: boolean;
  hasOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onLinkClick?: () => void;
  onAtBottomChange: (atBottom: boolean) => void;
}) {
  // Outgoing messages (sent by ChatOutbox), shown until the refetch has them.
  const outgoing = useOutbox(conversation.id);
  const loadedIds = useMemo(() => new Set(messages.map((m) => m.id)), [messages]);
  useEffect(() => outboxStore.removeSent(loadedIds), [loadedIds]);
  const shownPending: OutgoingMessage[] = outgoing.filter(
    (p) => p.sentId == null || !loadedIds.has(p.sentId),
  );

  // A sentinel after the newest message tells whether it's in view.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = scrollerRef.current;
    const target = bottomRef.current;
    if (!root || !target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => onAtBottomChange(entry.isIntersecting),
      { root, rootMargin: '0px 0px 48px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [onAtBottomChange]);

  // Read receipt under my latest message.
  const myLatest = [...messages]
    .reverse()
    .find((m) => m.senderStaffId === meId && m.kind === 'message' && !m.deleted);
  const readers = myLatest
    ? conversation.members.filter(
        (m) =>
          m.staffId !== meId &&
          m.lastReadMessageId != null &&
          m.lastReadMessageId >= myLatest.id,
      )
    : [];
  const isLastMessageMine =
    myLatest != null && messages[messages.length - 1]?.id === myLatest.id;

  return (
    // column-reverse keeps the view pinned to the newest message.
    <div
      ref={scrollerRef}
      className='flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain px-3 py-3'
    >
      <div className='space-y-1'>
        {hasOlder && (
          <div className='flex justify-center pb-2'>
            <Button variant='ghost' size='sm' onClick={onLoadOlder} disabled={loadingOlder}>
              {loadingOlder && <Loader2 className='animate-spin' />}
              Load earlier messages
            </Button>
          </div>
        )}
        {!hasOlder && !loading && !error && (
          <p className='pb-2 text-center text-xs text-muted-foreground'>
            Messages older than 4 months are deleted.
          </p>
        )}
        {loading ? (
          <div className='flex justify-center py-8'>
            <Loader2 className='size-5 animate-spin text-muted-foreground' />
          </div>
        ) : error ? (
          <p className='py-8 text-center text-sm text-destructive'>
            Couldn&apos;t load messages.
          </p>
        ) : messages.length === 0 && shownPending.length === 0 ? (
          <p className='py-8 text-center text-sm text-muted-foreground'>
            No messages yet. Say hello.
          </p>
        ) : null}

        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
          const grouped =
            !newDay &&
            prev &&
            prev.kind === 'message' &&
            m.kind === 'message' &&
            prev.senderStaffId === m.senderStaffId &&
            Date.parse(m.createdAt) - Date.parse(prev.createdAt) < GROUP_GAP_MS;
          return (
            <div key={m.id}>
              {newDay && (
                <div className='flex justify-center py-2'>
                  <span className='rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs text-muted-foreground'>
                    {fmtDayLabel(m.createdAt)}
                  </span>
                </div>
              )}
              {m.kind === 'system' ? (
                <p className='py-1 text-center text-xs text-muted-foreground'>
                  {m.body}
                </p>
              ) : (
                <MessageBubble
                  members={conversation.members}
                  meId={meId}
                  message={m}
                  mine={m.senderStaffId === meId}
                  showSender={conversation.kind === 'group' && !grouped}
                  grouped={!!grouped}
                  conversationId={conversation.id}
                  onLinkClick={onLinkClick}
                />
              )}
              {myLatest?.id === m.id && isLastMessageMine && readers.length > 0 && (
                <p
                  className='flex items-center justify-end gap-1 pr-1 pt-0.5 text-[11px] text-muted-foreground'
                  title={readers.map((r) => r.name).join(', ')}
                >
                  <CheckCheckIcon className='size-3.5' />
                  {conversation.kind === 'direct'
                    ? 'Seen'
                    : `Seen by ${readers.length}`}
                </p>
              )}
            </div>
          );
        })}

        {shownPending.map((p) => (
          <div key={p.clientKey} className='flex flex-col items-end pt-1'>
            <div
              className={cn(
                'max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3 py-2 text-sm text-brand-foreground',
                p.status !== 'failed' && 'opacity-70',
              )}
            >
              {p.body && (
                <RichText
                  body={p.body}
                  links={[]}
                  members={conversation.members}
                  mine
                  meId={meId}
                />
              )}
              {p.links.length > 0 && (
                <div className={cn('flex flex-wrap gap-1.5', p.body && 'mt-1.5')}>
                  {p.links.map((l) => (
                    <span
                      key={`${l.entityType}:${l.entityId}`}
                      className='inline-flex max-w-full items-center rounded-md border border-white/30 bg-white/15 px-2 py-1 text-xs'
                    >
                      <span className='truncate'>{l.label}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
            {p.status === 'failed' ? (
              <button
                type='button'
                className='mt-0.5 flex min-h-8 items-center gap-1 px-1 text-xs text-destructive'
                onClick={() => outboxStore.retry(p.clientKey)}
              >
                <AlertCircleIcon className='size-3.5' /> Not sent · Retry
                <RotateCwIcon className='size-3' />
              </button>
            ) : (
              <span className='mt-0.5 text-[11px] text-muted-foreground'>Sending…</span>
            )}
          </div>
        ))}
        <div ref={bottomRef} aria-hidden className='h-px' />
      </div>
    </div>
  );
}

function linkHref(link: ChatLink): string | null {
  if (!link.available) return null;
  switch (link.entityType) {
    case 'client':
      return `/clients/${link.entityId}`;
    case 'business':
      return link.clientId
        ? `/clients/${link.clientId}/businesses/${link.entityId}`
        : null;
    case 'appointment':
      return `/appointments/${encodeURIComponent(link.pageId ?? String(link.entityId))}`;
    case 'task':
    case 'activity':
      return null;
  }
}

const LINK_ICONS = {
  client: UserIcon,
  business: Building2Icon,
  task: BriefcaseIcon,
  activity: StickyNoteIcon,
  appointment: CalendarIcon,
} as const;

function LinkChip({
  link,
  mine,
  onClick,
}: {
  link: ChatLink;
  mine: boolean;
  onClick?: () => void;
}) {
  const Icon = LINK_ICONS[link.entityType];
  const href = linkHref(link);
  // Work items, notes and touchpoints open in their own dialog.
  const opensDialog =
    link.available &&
    (link.entityType === 'task' || link.entityType === 'activity');
  const body = (
    <>
      <Icon className='size-3.5 shrink-0' />
      <span className='truncate'>{link.available ? link.title : 'Unavailable'}</span>
    </>
  );
  const cls = cn(
    'inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs',
    mine
      ? 'border-white/30 bg-white/15 text-brand-foreground'
      : 'border-neutral-200 bg-white text-foreground',
    !href && !opensDialog && 'opacity-60',
  );
  if (opensDialog) {
    return (
      <button
        type='button'
        className={cn(cls, 'hover:underline')}
        onClick={() => {
          onClick?.();
          viewRecord({ entityType: link.entityType, entityId: link.entityId });
        }}
      >
        {body}
      </button>
    );
  }
  return href ? (
    <Link href={href} className={cn(cls, 'hover:underline')} onClick={onClick}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}

function MessageBubble({
  members,
  meId,
  message,
  mine,
  showSender,
  grouped,
  conversationId,
  onLinkClick,
}: {
  members: ChatConversation['members'];
  meId: number | undefined;
  message: ChatMessage;
  mine: boolean;
  showSender: boolean;
  grouped: boolean;
  conversationId: number;
  onLinkClick?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useDeleteMessage(conversationId);
  const editable = mine && !message.deleted && canStillEdit(message.createdAt);
  // Attached records show as chips; @ references show in the text.
  const inline = new Set(
    extractRefs(message.body).links.map((l) => `${l.entityType}:${l.entityId}`),
  );
  const chips = message.links.filter(
    (l) =>
      l.source === 'attached' ||
      (l.source == null && !inline.has(`${l.entityType}:${l.entityId}`)),
  );

  return (
    <div className={cn('group flex flex-col', mine ? 'items-end' : 'items-start', grouped ? 'pt-0.5' : 'pt-2')}>
      {showSender && !mine && (
        <span className='px-1 pb-0.5 text-xs font-medium text-muted-foreground'>
          {message.senderName ?? 'Former staff'}
        </span>
      )}
      <div className={cn('flex max-w-[85%] items-center gap-1', mine && 'flex-row-reverse')}>
        {editing ? (
          <EditBox
            message={message}
            members={members}
            meId={meId}
            conversationId={conversationId}
            onDone={() => setEditing(false)}
          />
        ) : (
          <div
            className={cn(
              'rounded-2xl px-3 py-2 text-sm',
              message.deleted
                ? 'border border-dashed bg-transparent italic text-muted-foreground'
                : mine
                  ? 'rounded-br-md bg-brand text-brand-foreground'
                  : 'rounded-bl-md bg-neutral-100 text-foreground',
            )}
          >
            {message.deleted ? (
              'Message deleted'
            ) : (
              <>
                {message.body && (
                  <RichText
                    body={message.body}
                    links={message.links}
                    members={members}
                    mine={mine}
                    meId={meId}
                    onLinkClick={onLinkClick}
                  />
                )}
                {chips.length > 0 && (
                  <div className={cn('flex flex-wrap gap-1.5', message.body && 'mt-1.5')}>
                    {chips.map((l) => (
                      <LinkChip
                        key={`${l.entityType}:${l.entityId}`}
                        link={l}
                        mine={mine}
                        onClick={onLinkClick}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {mine && !message.deleted && !editing && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant='ghost'
                size='icon-sm'
                aria-label='Message options'
                className='shrink-0 opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100'
              >
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align={mine ? 'end' : 'start'}>
              {editable && (
                <DropdownMenuItem onSelect={() => setEditing(true)}>
                  <PencilIcon /> Edit
                </DropdownMenuItem>
              )}
              <DropdownMenuItem variant='destructive' onSelect={() => setConfirmDelete(true)}>
                <Trash2Icon /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {!grouped || message.editedAt ? (
        <span className='px-1 pt-0.5 text-[11px] text-muted-foreground'>
          {fmtMessageTime(message.createdAt)}
          {message.editedAt && !message.deleted && ' · edited'}
        </span>
      ) : null}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message?</AlertDialogTitle>
            <AlertDialogDescription>
              Everyone in the conversation will see “Message deleted” instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                del.mutate(message.id, { onError: (e) => toast.error(e.message) })
              }
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * Message text with @ references: records as inline links (their current,
 * permission-checked title), people as highlighted names.
 */
function RichText({
  body,
  links,
  members,
  mine,
  meId,
  onLinkClick,
}: {
  body: string;
  links: ChatLink[];
  /** Current members: a mention shows as one only for them. */
  members: ChatConversation['members'];
  mine: boolean;
  meId: number | undefined;
  onLinkClick?: () => void;
}) {
  const byKey = new Map(links.map((l) => [`${l.entityType}:${l.entityId}`, l]));
  const names = new Map(members.map((m) => [m.staffId, m.name]));
  return (
    <span className='whitespace-pre-wrap break-words'>
      {parseBody(body).map((seg, i) => {
        if (seg.kind === 'text') return <MessageText key={i} text={seg.text} />;
        if (seg.type === 'staff') {
          const name = names.get(seg.id);
          // Not (or no longer) in the conversation: plain text.
          if (!name) return <span key={i}>@{seg.label}</span>;
          return (
            <span
              key={i}
              className={cn(
                'rounded px-0.5 font-semibold',
                seg.id === meId &&
                  (mine ? 'bg-white/25' : 'bg-brand-soft text-brand'),
              )}
            >
              @{name}
            </span>
          );
        }
        const link = byKey.get(`${seg.type}:${seg.id}`);
        // Sending, or not resolved yet: show what the sender picked.
        if (!link) {
          return (
            <span key={i} className='font-medium underline decoration-dotted underline-offset-2'>
              @{seg.label}
            </span>
          );
        }
        return <InlineRef key={i} link={link} mine={mine} onClick={onLinkClick} />;
      })}
    </span>
  );
}

function InlineRef({
  link,
  mine,
  onClick,
}: {
  link: ChatLink;
  mine: boolean;
  onClick?: () => void;
}) {
  const Icon = LINK_ICONS[link.entityType];
  const title = link.available ? link.title : 'Unavailable';
  const cls = cn(
    'inline-flex max-w-full items-baseline gap-1 rounded px-1 align-baseline font-medium',
    mine ? 'bg-white/20 text-brand-foreground' : 'bg-white text-brand ring-1 ring-neutral-200',
    !link.available && 'opacity-60',
  );
  const content = (
    <>
      <Icon className='size-3.5 shrink-0 self-center' />
      <span className='truncate'>{title}</span>
    </>
  );
  if (!link.available) return <span className={cls}>{content}</span>;
  if (link.entityType === 'task' || link.entityType === 'activity') {
    return (
      <button
        type='button'
        className={cn(cls, 'hover:underline')}
        onClick={() => {
          onClick?.();
          viewRecord({ entityType: link.entityType, entityId: link.entityId });
        }}
      >
        {content}
      </button>
    );
  }
  const href = linkHref(link);
  return href ? (
    <Link href={href} className={cn(cls, 'hover:underline')} onClick={onClick}>
      {content}
    </Link>
  ) : (
    <span className={cls}>{content}</span>
  );
}

/** Editing your own message, with the same @ references as the message box. */
function EditBox({
  message,
  members,
  meId,
  conversationId,
  onDone,
}: {
  message: ChatMessage;
  members: ChatConversation['members'];
  meId: number | undefined;
  conversationId: number;
  onDone: () => void;
}) {
  const initial = useMemo(() => toEditable(message.body), [message.body]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const input = useMentionInput({
    textareaRef,
    members,
    meId,
    initialText: initial.text,
    initialRefs: initial.refs,
  });
  const edit = useEditMessage(conversationId);

  const save = () => {
    const body = input.encoded().trim();
    if (!body || body === message.body) {
      onDone();
      return;
    }
    edit.mutate(
      { id: message.id, body },
      { onSuccess: onDone, onError: (e) => toast.error(e.message) },
    );
  };

  return (
    <div className='relative w-72 max-w-full space-y-2 rounded-2xl border bg-white p-2'>
      <MentionPicker input={input} />
      <Textarea
        ref={textareaRef}
        {...input.clipboard}
        value={input.text}
        onChange={(e) =>
          input.update(e.target.value, e.target.selectionStart ?? e.target.value.length)
        }
        onSelect={(e) => {
          const t = e.currentTarget;
          if (t.selectionStart === t.selectionEnd) input.update(t.value, t.selectionStart);
        }}
        onBlur={() => setTimeout(input.close, 150)}
        maxLength={3000}
        autoFocus
        className='min-h-16 text-base sm:text-sm'
        aria-label='Edit message'
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (input.onPickerKey(e)) return;
          if (e.key === 'Escape') onDone();
          if (e.key === 'Enter' && !e.shiftKey && !isCoarsePointer()) {
            e.preventDefault();
            save();
          }
        }}
      />
      <div className='flex justify-end gap-2'>
        <Button size='sm' variant='ghost' onClick={onDone}>
          Cancel
        </Button>
        <Button size='sm' onClick={save} disabled={edit.isPending}>
          {edit.isPending && <Loader2 className='animate-spin' />}
          Save
        </Button>
      </div>
    </div>
  );
}
