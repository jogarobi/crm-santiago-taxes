'use client';

import { useState } from 'react';
import { Building2Icon, Loader2, PaperclipIcon, UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useSearch } from '@/hooks/use-search';
import type { ChatLinkInput } from '@/lib/types/chat';

export type Attachment = ChatLinkInput & { label: string };

/**
 * Paperclip button in the message box: search clients and businesses and
 * attach them as links. Other records are shared from their own dialogs.
 */
export function AttachPicker({
  onPick,
  disabled,
}: {
  onPick: (a: Attachment) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const { data, isFetching, isPlaceholderData } = useSearch(q);
  const term = q.trim();
  // Never offer results from a previous search while the new one loads.
  const current = term.length >= 2 && !isPlaceholderData ? data : undefined;
  const clients = current?.clients ?? [];
  const businesses = current?.businesses ?? [];

  const pick = (a: Attachment) => {
    onPick(a);
    setOpen(false);
    setQ('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          className='shrink-0'
          aria-label='Attach a client or business'
          title='Attach a client or business'
          disabled={disabled}
        >
          <PaperclipIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='start' side='top' className='w-80 max-w-[calc(100vw-2rem)] p-2'>
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder='Search clients and businesses'
          aria-label='Search clients and businesses'
          className='text-base sm:text-sm'
        />
        <div className='mt-2 max-h-64 overflow-y-auto'>
          {term.length < 2 ? (
            <p className='px-2 py-3 text-sm text-muted-foreground'>
              Type at least 2 letters.
            </p>
          ) : isFetching && !current ? (
            <div className='flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground'>
              <Loader2 className='size-4 animate-spin' /> Searching…
            </div>
          ) : clients.length === 0 && businesses.length === 0 ? (
            <p className='px-2 py-3 text-sm text-muted-foreground'>No matches.</p>
          ) : (
            <ul>
              {clients.map((c) => (
                <li key={`c${c.id}`}>
                  <button
                    type='button'
                    className='flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-neutral-100'
                    onClick={() =>
                      pick({ entityType: 'client', entityId: c.id, label: c.name })
                    }
                  >
                    <UserIcon className='size-4 shrink-0 text-muted-foreground' />
                    <span className='truncate'>{c.name}</span>
                  </button>
                </li>
              ))}
              {businesses.map((b) => (
                <li key={`b${b.id}`}>
                  <button
                    type='button'
                    className='flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-neutral-100'
                    onClick={() =>
                      pick({ entityType: 'business', entityId: b.id, label: b.name })
                    }
                  >
                    <Building2Icon className='size-4 shrink-0 text-muted-foreground' />
                    <span className='truncate'>{b.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
