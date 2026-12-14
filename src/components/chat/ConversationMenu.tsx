'use client';

import { useState } from 'react';
import {
  BellIcon,
  BellOffIcon,
  Loader2,
  LogOutIcon,
  MoreVerticalIcon,
  PencilIcon,
  UserMinusIcon,
  UsersIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Input } from '@/components/ui/input';
import {
  useAddMembers,
  useRemoveMember,
  useUpdateConversation,
} from '@/hooks/use-chat';
import type { ChatConversation } from '@/lib/types/chat';
import { Avatar } from './chat-format';
import { StaffPicker } from './NewChatDialog';

/** Mute, and for groups: rename, members, leave. */
export function ConversationMenu({
  conversation,
  meId,
  onLeft,
}: {
  conversation: ChatConversation;
  meId: number | undefined;
  onLeft: () => void;
}) {
  const [dialog, setDialog] = useState<'rename' | 'members' | 'leave' | null>(
    null,
  );
  const update = useUpdateConversation(conversation.id);
  const isGroup = conversation.kind === 'group';

  const toggleMute = () =>
    update.mutate(
      { muted: !conversation.muted },
      {
        onSuccess: () =>
          toast(conversation.muted ? 'Notifications back on' : 'Conversation muted'),
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant='ghost' size='icon-sm' aria-label='Conversation options'>
            <MoreVerticalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-48'>
          <DropdownMenuItem onSelect={toggleMute}>
            {conversation.muted ? <BellIcon /> : <BellOffIcon />}
            {conversation.muted ? 'Unmute' : 'Mute'}
          </DropdownMenuItem>
          {isGroup && (
            <>
              <DropdownMenuItem onSelect={() => setDialog('members')}>
                <UsersIcon /> Members
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDialog('rename')}>
                <PencilIcon /> Rename group
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant='destructive'
                onSelect={() => setDialog('leave')}
              >
                <LogOutIcon /> Leave group
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {isGroup && (
        <>
          <RenameDialog
            conversation={conversation}
            open={dialog === 'rename'}
            onOpenChange={(o) => setDialog(o ? 'rename' : null)}
          />
          <MembersDialog
            conversation={conversation}
            meId={meId}
            open={dialog === 'members'}
            onOpenChange={(o) => setDialog(o ? 'members' : null)}
          />
          <LeaveDialog
            conversation={conversation}
            meId={meId}
            open={dialog === 'leave'}
            onOpenChange={(o) => setDialog(o ? 'leave' : null)}
            onLeft={onLeft}
          />
        </>
      )}
    </>
  );
}

function RenameDialog({
  conversation,
  open,
  onOpenChange,
}: {
  conversation: ChatConversation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [title, setTitle] = useState(conversation.groupTitle ?? '');
  const update = useUpdateConversation(conversation.id);
  const save = () =>
    update.mutate(
      { title: title.trim() },
      {
        onSuccess: () => onOpenChange(false),
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setTitle(conversation.groupTitle ?? '');
        onOpenChange(o);
      }}
    >
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>Rename group</DialogTitle>
          <DialogDescription>Everyone in the group sees the new name.</DialogDescription>
        </DialogHeader>
        <Input
          value={title}
          maxLength={100}
          onChange={(e) => setTitle(e.target.value)}
          aria-label='Group name'
          onKeyDown={(e) => {
            if (e.key === 'Enter' && title.trim()) save();
          }}
        />
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!title.trim() || update.isPending}>
            {update.isPending && <Loader2 className='animate-spin' />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MembersDialog({
  conversation,
  meId,
  open,
  onOpenChange,
}: {
  conversation: ChatConversation;
  meId: number | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [adding, setAdding] = useState<number[]>([]);
  const add = useAddMembers(conversation.id);
  const remove = useRemoveMember(conversation.id);
  const memberIds = conversation.members.map((m) => m.staffId);

  const addSelected = () =>
    add.mutate(adding, {
      onSuccess: () => setAdding([]),
      onError: (e) => toast.error(e.message),
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setAdding([]);
        onOpenChange(o);
      }}
    >
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Members</DialogTitle>
          <DialogDescription>
            Anyone in the group can add or remove people.
          </DialogDescription>
        </DialogHeader>
        <ul className='max-h-56 divide-y overflow-y-auto rounded-md border'>
          {conversation.members.map((m) => (
            <li key={m.staffId} className='flex items-center gap-3 px-3 py-2'>
              <Avatar name={m.name} className='size-7 text-[11px]' />
              <span className='flex-1 text-sm'>
                {m.name}
                {m.staffId === meId && (
                  <span className='text-muted-foreground'> (you)</span>
                )}
              </span>
              {m.staffId !== meId && (
                <Button
                  variant='ghost'
                  size='icon-sm'
                  aria-label={`Remove ${m.name}`}
                  title={`Remove ${m.name}`}
                  disabled={remove.isPending}
                  onClick={() =>
                    remove.mutate(m.staffId, {
                      onError: (e) => toast.error(e.message),
                    })
                  }
                >
                  <UserMinusIcon />
                </Button>
              )}
            </li>
          ))}
        </ul>
        <div className='space-y-2'>
          <p className='text-sm font-medium'>Add people</p>
          <StaffPicker selected={adding} onChange={setAdding} exclude={memberIds} />
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Done
          </Button>
          <Button
            onClick={addSelected}
            disabled={adding.length === 0 || add.isPending}
          >
            {add.isPending && <Loader2 className='animate-spin' />}
            Add {adding.length > 0 ? adding.length : ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LeaveDialog({
  conversation,
  meId,
  open,
  onOpenChange,
  onLeft,
}: {
  conversation: ChatConversation;
  meId: number | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLeft: () => void;
}) {
  const remove = useRemoveMember(conversation.id);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave “{conversation.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            You won&apos;t see this group&apos;s messages anymore unless someone adds you
            back.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={meId == null || remove.isPending}
            onClick={(e) => {
              e.preventDefault();
              if (meId == null) return;
              remove.mutate(meId, {
                onSuccess: () => {
                  onOpenChange(false);
                  onLeft();
                },
                onError: (err) => toast.error(err.message),
              });
            }}
          >
            Leave group
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
