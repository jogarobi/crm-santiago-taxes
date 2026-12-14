'use client';

import { useEffect, useRef, useState } from 'react';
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
  // While a new conversation is being created the dialog can't be dismissed,
  // so a cancel can't race the send.
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={target != null} onOpenChange={(o) => !o && !busy && close()}>
      {target && (
        <ShareDialogBody
          key={`${target.entityType}:${target.entityId}`}
          target={target}
          onDone={close}
          onBusyChange={setBusy}
        />
      )}
    </Dialog>
  );
}

function ShareDialogBody({
  target,
  onDone,
  onBusyChange,
}: {
  target: ShareTarget;
  onDone: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  // Guards against finishing after this dialog closed (or another opened).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      onBusyChange(false);
    };
  }, [onBusyChange]);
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
      onBusyChange(true);
      try {
        const { conversation } = await create.mutateAsync({
          memberStaffIds: people,
          title: needsTitle ? title.trim() : undefined,
        });
        conversationId = conversation.id;
      } catch (e) {
        if (mounted.current) {
          toast.error(e instanceof Error ? e.message : 'Could not start the chat');
        }
        return;
      } finally {
        onBusyChange(false);
      }
      if (!mounted.current) return;
    }
    outboxStore.enqueue(conversationId, text.trim(), [target]);
    onDone();
    // The send queue reports a failure itself.
    toast('Sending to chat…', {
      action: { label: 'Open', onClick: () => openConversation(conversationId) },
    });
  };

  return (
    <DialogContent
      className='max-h-[90dvh] overflow-y-auto sm:max-w-md'
      onEscapeKeyDown={(e) => create.isPending && e.preventDefault()}
      onPointerDownOutside={(e) => create.isPending && e.preventDefault()}
    >
      <DialogHeader>
        <DialogTitle>Share in chat</DialogTitle>
        <DialogDescription className='truncate'>{target.label}</DialogDescription>
      </DialogHeader>

      {isNew ? (
        <div className='flex items-center justify-between rounded-md border bg-brand-soft px-3 py-2 text-sm'>
          <span className='font-medium'>New conversation</span>
          <Button
            variant='link'
            size='sm'
            className='h-auto p-0'
            disabled={create.isPending}
            onClick={() => setChoice(null)}
          >
            Pick an existing one
          </Button>
        </div>
      ) : (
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
      )}

      {isNew && (
        <fieldset disabled={create.isPending} className='contents'>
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
        </fieldset>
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
        <Button variant='outline' onClick={onDone} disabled={create.isPending}>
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
