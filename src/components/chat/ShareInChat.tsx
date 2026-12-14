'use client';

import { useState } from 'react';
import { Loader2, MessageSquareShareIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreateConversation, useInbox } from '@/hooks/use-chat';
import { useCurrentStaff } from '@/hooks/use-staff';
import { cn } from '@/lib/utils';
import { Avatar } from './chat-format';
import { StaffPicker } from './NewChatDialog';
import {
  openConversation,
  outboxStore,
  shareInChat,
  useShareTarget,
  type ShareTarget,
} from './chat-state';

/** A "Share in chat" button for a record. Opens the shared share dialog. */
export function ShareInChatButton({
  target,
  iconOnly,
  className,
  variant = 'outline',
  size = 'sm',
}: {
  target: ShareTarget;
  iconOnly?: boolean;
  className?: string;
  variant?: 'outline' | 'ghost';
  size?: 'sm' | 'icon-sm';
}) {
  return (
    <Button
      type='button'
      variant={variant}
      size={size}
      className={className}
      aria-label='Share in chat'
      title='Share in chat'
      onClick={(e) => {
        e.stopPropagation();
        shareInChat(target);
      }}
    >
      <MessageSquareShareIcon />
      {!iconOnly && 'Share in chat'}
    </Button>
  );
}

/**
 * The "Share in chat" dialog: pick a conversation (or start one), add an
 * optional message, and send the record as a link. Mounted once in the
 * (app) layout; opened with shareInChat().
 */
export function ShareInChatHost() {
  const { target, close } = useShareTarget();
  return (
    <Dialog open={target != null} onOpenChange={(o) => !o && close()}>
      {target && (
        <ShareDialogBody key={`${target.entityType}:${target.entityId}`} target={target} onDone={close} />
      )}
    </Dialog>
  );
}

function ShareDialogBody({
  target,
  onDone,
}: {
  target: ShareTarget;
  onDone: () => void;
}) {
  const { data: inbox, isLoading } = useInbox();
  const { data: me } = useCurrentStaff();
  const create = useCreateConversation();
  const [choice, setChoice] = useState<number | 'new' | null>(null);
  const [people, setPeople] = useState<number[]>([]);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');

  // Direct chats with someone inactive are read-only.
  const conversations = (inbox ?? []).filter(
    (c) =>
      !(
        c.kind === 'direct' &&
        c.members.some((m) => m.staffId !== me?.id && !m.active)
      ),
  );
  const isNew = choice === 'new';
  const needsTitle = isNew && people.length > 1;
  const canSend =
    !create.isPending &&
    (typeof choice === 'number' ||
      (isNew && people.length > 0 && (!needsTitle || title.trim().length > 0)));

  const send = async () => {
    if (!canSend) return;
    let conversationId: number;
    if (typeof choice === 'number') {
      conversationId = choice;
    } else {
      try {
        const { conversation } = await create.mutateAsync({
          memberStaffIds: people,
          title: needsTitle ? title.trim() : undefined,
        });
        conversationId = conversation.id;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Could not start the chat');
        return;
      }
    }
    outboxStore.enqueue(conversationId, text.trim(), [target]);
    onDone();
    toast.success('Shared in chat', {
      action: { label: 'Open', onClick: () => openConversation(conversationId) },
    });
  };

  return (
    <DialogContent className='sm:max-w-md'>
      <DialogHeader>
        <DialogTitle>Share in chat</DialogTitle>
        <DialogDescription className='truncate'>{target.label}</DialogDescription>
      </DialogHeader>

      <div className='max-h-60 overflow-y-auto rounded-md border'>
        <button
          type='button'
          onClick={() => setChoice('new')}
          aria-pressed={isNew}
          className={cn(
            'flex w-full items-center gap-3 border-b px-3 py-2 text-left text-sm hover:bg-neutral-50',
            isNew && 'bg-brand-soft hover:bg-brand-soft',
          )}
        >
          <span className='inline-flex size-8 items-center justify-center rounded-full border border-dashed'>
            <PlusIcon className='size-4' />
          </span>
          New conversation
        </button>
        {isLoading ? (
          <div className='flex items-center gap-2 p-3 text-sm text-muted-foreground'>
            <Loader2 className='size-4 animate-spin' /> Loading…
          </div>
        ) : (
          conversations.map((c) => (
            <button
              key={c.id}
              type='button'
              onClick={() => setChoice(c.id)}
              aria-pressed={choice === c.id}
              className={cn(
                'flex w-full items-center gap-3 border-b px-3 py-2 text-left text-sm last:border-b-0 hover:bg-neutral-50',
                choice === c.id && 'bg-brand-soft hover:bg-brand-soft',
              )}
            >
              <Avatar name={c.title} group={c.kind === 'group'} className='size-8' />
              <span className='truncate'>{c.title}</span>
            </button>
          ))
        )}
      </div>

      {isNew && (
        <div className='space-y-2'>
          <StaffPicker selected={people} onChange={setPeople} />
          {needsTitle && (
            <div className='space-y-1.5'>
              <Label htmlFor='share-group-title'>Group name</Label>
              <Input
                id='share-group-title'
                value={title}
                maxLength={100}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      <div className='space-y-1.5'>
        <Label htmlFor='share-message'>Message (optional)</Label>
        <Textarea
          id='share-message'
          value={text}
          maxLength={4000}
          onChange={(e) => setText(e.target.value)}
          placeholder='Add a note for the team'
          className='min-h-16 text-base sm:text-sm'
        />
      </div>

      <DialogFooter>
        <Button variant='outline' onClick={onDone}>
          Cancel
        </Button>
        <Button onClick={send} disabled={!canSend}>
          {create.isPending && <Loader2 className='animate-spin' />}
          Send
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
