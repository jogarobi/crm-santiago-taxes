'use client';

import { useMemo, useState } from 'react';
import { Loader2, SearchIcon } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentStaff, useStaff } from '@/hooks/use-staff';
import { useCreateConversation } from '@/hooks/use-chat';
import { Avatar } from './chat-format';

/** Active staff other than me, for picking chat members. */
export function useChatStaffOptions(exclude: number[] = []) {
  const { data: me } = useCurrentStaff();
  const { data, isLoading } = useStaff({ pageSize: 200 });
  const options = useMemo(
    () =>
      (data?.data ?? [])
        .filter(
          (s) =>
            s.status?.toLowerCase() === 'active' &&
            s.id !== me?.id &&
            !exclude.includes(s.id),
        )
        .map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`.trim() }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data, me?.id, exclude],
  );
  return { options, isLoading };
}

export function StaffPicker({
  selected,
  onChange,
  exclude,
}: {
  selected: number[];
  onChange: (ids: number[]) => void;
  exclude?: number[];
}) {
  const [search, setSearch] = useState('');
  const { options, isLoading } = useChatStaffOptions(exclude);
  const shown = options.filter((o) =>
    o.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className='space-y-2'>
      <div className='relative'>
        <SearchIcon className='absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search people'
          className='pl-8'
          aria-label='Search people'
        />
      </div>
      <div className='max-h-64 overflow-y-auto rounded-md border'>
        {isLoading ? (
          <div className='flex items-center gap-2 p-3 text-sm text-muted-foreground'>
            <Loader2 className='size-4 animate-spin' /> Loading people…
          </div>
        ) : shown.length === 0 ? (
          <p className='p-3 text-sm text-muted-foreground'>No one found.</p>
        ) : (
          shown.map((o) => {
            const checked = selected.includes(o.id);
            return (
              <label
                key={o.id}
                className='flex cursor-pointer items-center gap-3 border-b px-3 py-2 last:border-b-0 hover:bg-neutral-50'
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(v) =>
                    onChange(
                      v
                        ? [...selected, o.id]
                        : selected.filter((id) => id !== o.id),
                    )
                  }
                />
                <Avatar name={o.name} className='size-7 text-[11px]' />
                <span className='text-sm'>{o.name}</span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

/** Start a direct chat (one person) or a group (two or more, with a title). */
export function NewChatDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (conversationId: number) => void;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [title, setTitle] = useState('');
  const create = useCreateConversation();
  const isGroup = selected.length > 1;
  const canSubmit =
    selected.length > 0 && (!isGroup || title.trim().length > 0) && !create.isPending;

  const reset = () => {
    setSelected([]);
    setTitle('');
  };

  const submit = () => {
    if (!canSubmit) return;
    create.mutate(
      { memberStaffIds: selected, title: isGroup ? title.trim() : undefined },
      {
        onSuccess: ({ conversation }) => {
          reset();
          onOpenChange(false);
          onCreated(conversation.id);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>
            Pick one person for a direct chat, or several for a group.
          </DialogDescription>
        </DialogHeader>
        <StaffPicker selected={selected} onChange={setSelected} />
        {isGroup && (
          <div className='space-y-1.5'>
            <Label htmlFor='chat-group-title'>Group name</Label>
            <Input
              id='chat-group-title'
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='e.g. Tax season team'
            />
          </div>
        )}
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {create.isPending && <Loader2 className='animate-spin' />}
            {isGroup ? 'Create group' : 'Start chat'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
