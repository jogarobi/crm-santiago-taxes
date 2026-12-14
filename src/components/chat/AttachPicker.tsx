'use client';

import { useState } from 'react';
import {
  BriefcaseIcon,
  Building2Icon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Loader2,
  MessageSquareTextIcon,
  PaperclipIcon,
  StickyNoteIcon,
  UserIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useChatReferences, type ChatReferenceKind } from '@/hooks/use-chat';
import type { ChatLinkInput, ChatReference } from '@/lib/types/chat';
import { cn } from '@/lib/utils';
import { referenceDetail } from './chat-format';

export type Attachment = ChatLinkInput & { label: string };

const KINDS: { id: ChatReferenceKind; label: string; placeholder: string }[] = [
  { id: 'all', label: 'All', placeholder: 'Search clients, businesses, work items' },
  { id: 'client', label: 'Clients', placeholder: 'Search clients' },
  { id: 'business', label: 'Businesses', placeholder: 'Search businesses' },
  { id: 'task', label: 'Work items', placeholder: 'Search work item titles' },
  { id: 'note', label: 'Notes', placeholder: 'Search notes (their first line)' },
  { id: 'touchpoint', label: 'Touchpoints', placeholder: 'Search touchpoint summaries' },
  { id: 'appointment', label: 'Appointments', placeholder: 'Search service or client' },
];

const ICONS = {
  client: UserIcon,
  business: Building2Icon,
  task: BriefcaseIcon,
  activity: StickyNoteIcon,
  appointment: CalendarIcon,
} as const;

/**
 * Paperclip in the message box: pick a type (or All), search, and attach the
 * record as a chip under the message. Clients and businesses can be opened to
 * pick one of their work items, notes, touchpoints or appointments.
 */
export function AttachPicker({
  onPick,
  disabled,
}: {
  onPick: (a: Attachment) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ChatReferenceKind>('all');
  const [q, setQ] = useState('');
  const [drill, setDrill] = useState<ChatReference | null>(null);
  const term = q.trim();

  const search = useChatReferences(
    drill
      ? drill.type === 'client'
        ? { clientId: drill.id }
        : { businessId: drill.id }
      : term.length >= 2
        ? { q: term, type: kind }
        : null,
  );
  const results = search.data ?? [];
  const current = KINDS.find((k) => k.id === kind)!;

  const reset = () => {
    setQ('');
    setDrill(null);
  };

  const pick = (r: ChatReference) => {
    if (r.drill && !drill) {
      setDrill(r);
      return;
    }
    onPick({ entityType: r.type, entityId: r.id, label: r.label });
    setOpen(false);
    reset();
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          className='shrink-0'
          aria-label='Attach a record'
          title='Attach a record'
          disabled={disabled}
        >
          <PaperclipIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        side='top'
        className='w-[22rem] max-w-[calc(100vw-1rem)] p-2'
      >
        {drill ? (
          <button
            type='button'
            className='mb-2 flex min-h-9 w-full items-center gap-1 rounded-md px-1 text-left text-sm font-medium hover:bg-neutral-100'
            onClick={() => setDrill(null)}
          >
            <ChevronLeftIcon className='size-4' />
            <span className='truncate'>{drill.label}</span>
          </button>
        ) : (
          <>
            <div
              role='tablist'
              aria-label='Record type'
              className='-mx-1 mb-2 flex gap-1 overflow-x-auto px-1 pb-1'
            >
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type='button'
                  role='tab'
                  aria-selected={kind === k.id}
                  onClick={() => setKind(k.id)}
                  className={cn(
                    'min-h-8 shrink-0 rounded-full border px-2.5 text-xs whitespace-nowrap',
                    kind === k.id
                      ? 'border-brand bg-brand text-brand-foreground'
                      : 'bg-white hover:bg-neutral-100',
                  )}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <Input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={current.placeholder}
              aria-label={current.placeholder}
              className='text-base sm:text-sm'
            />
          </>
        )}

        <div className='mt-2 max-h-[min(16rem,35dvh)] overflow-y-auto overscroll-contain'>
          {!drill && term.length < 2 ? (
            <p className='px-2 py-3 text-sm text-muted-foreground'>
              Type at least 2 letters.
            </p>
          ) : search.isFetching && results.length === 0 ? (
            <div className='flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground'>
              <Loader2 className='size-4 animate-spin' /> Searching…
            </div>
          ) : search.isError ? (
            <p className='px-2 py-3 text-sm text-destructive'>Search failed.</p>
          ) : results.length === 0 ? (
            <p className='px-2 py-3 text-sm text-muted-foreground'>No matches.</p>
          ) : (
            <ul>
              {results.map((r) => {
                const Icon =
                  r.type === 'activity' && r.detail.startsWith('Touchpoint')
                    ? MessageSquareTextIcon
                    : ICONS[r.type];
                return (
                  <li key={`${r.type}${r.id}`}>
                    <button
                      type='button'
                      className='flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-neutral-100'
                      onClick={() => pick(r)}
                    >
                      <Icon className='size-4 shrink-0 text-muted-foreground' />
                      <span className='min-w-0 flex-1'>
                        <span className='block truncate'>{r.label}</span>
                        <span className='block truncate text-xs text-muted-foreground'>
                          {referenceDetail(r)}
                        </span>
                      </span>
                      {r.drill && !drill && (
                        <ChevronRightIcon
                          className='size-4 shrink-0 text-muted-foreground'
                          aria-label='Show their records'
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
