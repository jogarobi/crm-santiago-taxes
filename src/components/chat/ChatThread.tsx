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
  SendHorizontalIcon,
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
  useSendMessage,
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
import { markViewing } from './chat-state';

/** Messages from one sender within this gap are grouped together. */
const GROUP_GAP_MS = 5 * 60 * 1000;

type Pending = {
  clientKey: string;
  body: string;
  failed: boolean;
  /** Set once the server stored it; shown until the refetch brings it in. */
  sentId?: number;
};

function newKey() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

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

  // Callers key this component by conversation, so state resets on switch.
  const [pending, setPending] = useState<Pending[]>([]);

  // On screen: no toasts for this conversation.
  useEffect(() => markViewing(conversationId), [conversationId]);

  // Mark read when the newest message is on screen and the tab is visible.
  const newestId = messages.length ? messages[messages.length - 1].id : null;
  const lastRead = conversation?.lastReadMessageId ?? null;
  const markReadRef = useRef(markRead.mutate);
  useEffect(() => {
    markReadRef.current = markRead.mutate;
  }, [markRead.mutate]);
  useEffect(() => {
    if (newestId == null || (lastRead != null && lastRead >= newestId)) return;
    const mark = () => {
      if (document.visibilityState !== 'visible') return;
      markReadRef.current({ conversationId, messageId: newestId });
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [conversationId, newestId, lastRead]);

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
        pending={pending}
        meId={meId}
        loading={messagesQuery.isLoading}
        error={messagesQuery.isError}
        hasOlder={!!messagesQuery.hasNextPage}
        loadingOlder={messagesQuery.isFetchingNextPage}
        onLoadOlder={() => messagesQuery.fetchNextPage()}
        onRetry={(p) => setPending((list) => list.map((x) => (x.clientKey === p.clientKey ? { ...x, failed: false } : x)))}
        onLinkClick={onLinkClick}
        sendPending={setPending}
      />

      {readOnly ? (
        <p className='border-t px-4 py-3 text-center text-sm text-muted-foreground'>
          {others[0]?.name ?? 'This person'} is no longer active. You can read
          this chat but not reply.
        </p>
      ) : (
        <Composer onPending={setPending} />
      )}
    </div>
  );
}

function MessageList({
  conversation,
  messages,
  pending,
  meId,
  loading,
  error,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  onRetry,
  onLinkClick,
  sendPending,
}: {
  conversation: ChatConversation;
  messages: ChatMessage[];
  pending: Pending[];
  meId: number | undefined;
  loading: boolean;
  error: boolean;
  hasOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onRetry: (p: Pending) => void;
  onLinkClick?: () => void;
  sendPending: React.Dispatch<React.SetStateAction<Pending[]>>;
}) {
  const send = useSendMessage();
  const sendMessage = send.mutate;
  const sending = useRef(new Set<string>());

  // Sends queued by the composer (and retries), one at a time, in order.
  useEffect(() => {
    const next = pending.find(
      (p) => !p.failed && p.sentId == null && !sending.current.has(p.clientKey),
    );
    if (!next || sending.current.size > 0) return;
    sending.current.add(next.clientKey);
    sendMessage(
      { conversationId: conversation.id, body: next.body, clientKey: next.clientKey },
      {
        onSuccess: ({ messageId }) => {
          sending.current.delete(next.clientKey);
          sendPending((list) =>
            list.map((p) =>
              p.clientKey === next.clientKey ? { ...p, sentId: messageId } : p,
            ),
          );
        },
        onError: (e) => {
          sending.current.delete(next.clientKey);
          toast.error(e.message);
          sendPending((list) =>
            list.map((p) =>
              p.clientKey === next.clientKey ? { ...p, failed: true } : p,
            ),
          );
        },
      },
    );
  }, [pending, conversation.id, sendMessage, sendPending]);

  // Drop sent messages once the list includes them.
  const loadedIds = useMemo(() => new Set(messages.map((m) => m.id)), [messages]);
  useEffect(() => {
    if (pending.some((p) => p.sentId != null && loadedIds.has(p.sentId))) {
      sendPending((list) =>
        list.filter((p) => p.sentId == null || !loadedIds.has(p.sentId)),
      );
    }
  }, [loadedIds, pending, sendPending]);
  const shownPending = pending.filter(
    (p) => p.sentId == null || !loadedIds.has(p.sentId),
  );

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
    <div className='flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-3 py-3'>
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
                !p.failed && 'opacity-70',
              )}
            >
              <MessageText text={p.body} />
            </div>
            {p.failed ? (
              <button
                type='button'
                className='mt-0.5 flex items-center gap-1 text-[11px] text-destructive'
                onClick={() => onRetry(p)}
              >
                <AlertCircleIcon className='size-3.5' /> Not sent · Retry
                <RotateCwIcon className='size-3' />
              </button>
            ) : (
              <span className='mt-0.5 text-[11px] text-muted-foreground'>Sending…</span>
            )}
          </div>
        ))}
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
      return `/appointments/${link.entityId}`;
    case 'task':
    case 'activity':
      return link.clientId ? `/clients/${link.clientId}` : null;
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
  const body = (
    <>
      <Icon className='size-3.5 shrink-0' />
      <span className='truncate'>{link.title}</span>
    </>
  );
  const cls = cn(
    'inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs',
    mine
      ? 'border-white/30 bg-white/15 text-brand-foreground'
      : 'border-neutral-200 bg-white text-foreground',
    !href && 'opacity-60',
  );
  return href ? (
    <Link href={href} className={cn(cls, 'hover:underline')} onClick={onClick}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}

function MessageBubble({
  message,
  mine,
  showSender,
  grouped,
  conversationId,
  onLinkClick,
}: {
  message: ChatMessage;
  mine: boolean;
  showSender: boolean;
  grouped: boolean;
  conversationId: number;
  onLinkClick?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.body);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const edit = useEditMessage(conversationId);
  const del = useDeleteMessage(conversationId);
  const editable = mine && !message.deleted && canStillEdit(message.createdAt);

  const saveEdit = () => {
    const body = draft.trim();
    if (!body || body === message.body) {
      setEditing(false);
      return;
    }
    edit.mutate(
      { id: message.id, body },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <div className={cn('group flex flex-col', mine ? 'items-end' : 'items-start', grouped ? 'pt-0.5' : 'pt-2')}>
      {showSender && !mine && (
        <span className='px-1 pb-0.5 text-xs font-medium text-muted-foreground'>
          {message.senderName ?? 'Former staff'}
        </span>
      )}
      <div className={cn('flex max-w-[85%] items-center gap-1', mine && 'flex-row-reverse')}>
        {editing ? (
          <div className='w-72 max-w-full space-y-2 rounded-2xl border bg-white p-2'>
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={4000}
              autoFocus
              className='min-h-16 text-sm'
              aria-label='Edit message'
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
                if (e.key === 'Enter' && !e.shiftKey && !isCoarsePointer()) {
                  e.preventDefault();
                  saveEdit();
                }
              }}
            />
            <div className='flex justify-end gap-2'>
              <Button size='sm' variant='ghost' onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button size='sm' onClick={saveEdit} disabled={edit.isPending}>
                {edit.isPending && <Loader2 className='animate-spin' />}
                Save
              </Button>
            </div>
          </div>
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
                {message.body && <MessageText text={message.body} />}
                {message.links.length > 0 && (
                  <div className={cn('flex flex-wrap gap-1.5', message.body && 'mt-1.5')}>
                    {message.links.map((l) => (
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
                <DropdownMenuItem
                  onSelect={() => {
                    setDraft(message.body);
                    setEditing(true);
                  }}
                >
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

function Composer({
  onPending,
}: {
  onPending: React.Dispatch<React.SetStateAction<Pending[]>>;
}) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, up to a few lines.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    onPending((list) => [
      ...list,
      { clientKey: newKey(), body, failed: false },
    ]);
    setText('');
    ref.current?.focus();
  };

  return (
    <form
      className='flex items-end gap-2 border-t p-2'
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Textarea
        ref={ref}
        rows={1}
        value={text}
        maxLength={4000}
        onChange={(e) => setText(e.target.value)}
        placeholder='Write a message'
        aria-label='Message'
        className='max-h-40 min-h-10 resize-none py-2 text-base sm:text-sm'
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !isCoarsePointer()) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <Button
        type='submit'
        size='icon'
        disabled={!text.trim()}
        aria-label='Send'
        className='shrink-0'
      >
        <SendHorizontalIcon />
      </Button>
    </form>
  );
}
