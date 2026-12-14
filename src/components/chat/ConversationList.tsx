'use client';

import { useState } from 'react';
import { BellOffIcon, Loader2, SquarePenIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInbox } from '@/hooks/use-chat';
import { useCurrentStaff } from '@/hooks/use-staff';
import type { ChatConversation } from '@/lib/types/chat';
import { cn } from '@/lib/utils';
import { Avatar, fmtListTime } from './chat-format';
import { NewChatDialog } from './NewChatDialog';
import { NotificationToggle } from './NotificationToggle';

function preview(c: ChatConversation, meId: number | undefined) {
  const last = c.lastMessage;
  if (!last) return 'No messages yet';
  if (last.deleted) return 'Message deleted';
  const text = last.preview ?? '';
  if (last.kind === 'system') return text;
  if (last.senderStaffId === meId) return `You: ${text}`;
  if (c.kind === 'group' && last.senderName) {
    return `${last.senderName.split(' ')[0]}: ${text}`;
  }
  return text;
}

export function ConversationList({
  selectedId,
  onSelect,
  className,
  headerExtra,
}: {
  selectedId: number | null;
  onSelect: (id: number) => void;
  className?: string;
  /** Extra buttons in the header, e.g. expand or close in the panel. */
  headerExtra?: React.ReactNode;
}) {
  const { data, isLoading, isError } = useInbox();
  const { data: me } = useCurrentStaff();
  const [newOpen, setNewOpen] = useState(false);

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className='flex items-center gap-1 border-b px-3 py-2'>
        <h2 className='mr-auto text-sm font-semibold'>Messages</h2>
        <NotificationToggle />
        <Button
          variant='ghost'
          size='icon-sm'
          onClick={() => setNewOpen(true)}
          aria-label='New message'
          title='New message'
        >
          <SquarePenIcon />
        </Button>
        {headerExtra}
      </div>

      <div className='min-h-0 flex-1 overflow-y-auto'>
        {isLoading ? (
          <div className='flex items-center gap-2 p-4 text-sm text-muted-foreground'>
            <Loader2 className='size-4 animate-spin' /> Loading…
          </div>
        ) : isError ? (
          <p className='p-4 text-sm text-destructive'>
            Couldn&apos;t load your conversations.
          </p>
        ) : !data || data.length === 0 ? (
          <div className='p-6 text-center'>
            <p className='text-sm font-medium'>No conversations yet</p>
            <p className='mt-1 text-sm text-muted-foreground'>
              Message a teammate to get started.
            </p>
            <Button className='mt-4' size='sm' onClick={() => setNewOpen(true)}>
              New message
            </Button>
          </div>
        ) : (
          <ul>
            {data.map((c) => {
              // Muted: only unread @mentions stand out.
              const badge = c.muted ? c.unreadMentions : c.unreadCount;
              const unread = c.unreadCount > 0;
              return (
                <li key={c.id}>
                  <button
                    type='button'
                    onClick={() => onSelect(c.id)}
                    aria-current={c.id === selectedId ? 'true' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-neutral-50',
                      c.id === selectedId && 'bg-brand-soft hover:bg-brand-soft',
                    )}
                  >
                    <Avatar name={c.title} group={c.kind === 'group'} />
                    <span className='min-w-0 flex-1'>
                      <span className='flex items-baseline gap-2'>
                        <span
                          className={cn(
                            'truncate text-sm',
                            unread ? 'font-semibold' : 'font-medium',
                          )}
                        >
                          {c.title}
                        </span>
                        {c.muted && (
                          <BellOffIcon
                            className='size-3.5 shrink-0 text-muted-foreground'
                            aria-label='Muted'
                          />
                        )}
                        <span className='ml-auto shrink-0 text-xs text-muted-foreground'>
                          {fmtListTime(c.lastMessageAt ?? c.createdAt)}
                        </span>
                      </span>
                      <span className='flex items-center gap-2'>
                        <span
                          className={cn(
                            'truncate text-[13px]',
                            unread ? 'text-foreground' : 'text-muted-foreground',
                          )}
                        >
                          {preview(c, me?.id)}
                        </span>
                        {unread && (
                          <span
                            className={cn(
                              'ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold',
                              badge > 0
                                ? 'bg-brand text-brand-foreground'
                                : 'bg-neutral-200 text-neutral-700',
                            )}
                            aria-label={
                              c.unreadMentions > 0
                                ? `${c.unreadCount} unread, ${c.unreadMentions} mentioning you`
                                : `${c.unreadCount} unread`
                            }
                          >
                            {c.unreadMentions > 0 && '@'}
                            {c.unreadCount > 99 ? '99+' : c.unreadCount}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <NewChatDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        onCreated={onSelect}
      />
    </div>
  );
}
