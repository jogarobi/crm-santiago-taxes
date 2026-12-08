'use client';

import { useEffect, useState } from 'react';
import {
  Building2Icon,
  ChevronDownIcon,
  Loader2,
  SearchIcon,
  UserIcon,
  XIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useSearch } from '@/hooks/use-search';
import { cn } from '@/lib/utils';

export type PickedParty = {
  kind: 'client' | 'business';
  id: number;
  name: string;
};

/**
 * Filter button that narrows a list to one client or business. Searches by
 * name, phone, email, SSN or EIN last 4 through the global search.
 */
export function PartyFilter({
  value,
  onChange,
}: {
  value: PickedParty | null;
  onChange: (party: PickedParty | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const { data, isFetching } = useSearch(query);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input), 200);
    return () => clearTimeout(timer);
  }, [input]);

  const ready = query.trim().length >= 2;
  const options: PickedParty[] = ready
    ? [
        ...(data?.clients ?? []).map((c) => ({
          kind: 'client' as const,
          id: c.id,
          name: c.name,
        })),
        ...(data?.businesses ?? []).map((b) => ({
          kind: 'business' as const,
          id: b.id,
          name: b.name,
        })),
      ]
    : [];

  const pick = (party: PickedParty | null) => {
    onChange(party);
    setOpen(false);
    setInput('');
  };

  if (value) {
    const Icon = value.kind === 'client' ? UserIcon : Building2Icon;
    return (
      <span className='flex h-9 max-w-64 items-center gap-1.5 rounded-md border border-brand/30 bg-brand-soft pr-1 pl-3 text-sm text-brand'>
        <Icon className='size-4 shrink-0' aria-hidden />
        <span className='truncate font-medium' title={value.name}>
          {value.name}
        </span>
        <button
          type='button'
          onClick={() => onChange(null)}
          aria-label={`Stop filtering by ${value.name}`}
          className='flex size-7 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-brand/10'
        >
          <XIcon className='size-3.5' />
        </button>
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          className='h-9 bg-background font-normal text-neutral-700'
        >
          <UserIcon className='text-neutral-500' />
          Client or business
          <ChevronDownIcon className='text-neutral-400' />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-80 p-0'>
        <div className='relative border-b'>
          <SearchIcon className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400' />
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && options[0]) {
                e.preventDefault();
                pick(options[0]);
              }
            }}
            placeholder='Name, phone, email, SSN or EIN last 4'
            aria-label='Search clients and businesses'
            className='h-10 w-full bg-transparent pr-8 pl-9 text-sm outline-none placeholder:text-neutral-400'
          />
          {isFetching && (
            <Loader2 className='absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-neutral-400' />
          )}
        </div>
        {!ready ? (
          <p className='px-3 py-4 text-sm text-neutral-500'>
            Type at least 2 characters.
          </p>
        ) : options.length === 0 ? (
          <p className='px-3 py-4 text-sm text-neutral-500'>
            {isFetching ? 'Searching…' : 'No clients or businesses found.'}
          </p>
        ) : (
          <ul className='max-h-72 overflow-y-auto p-1'>
            {options.map((o, i) => {
              const Icon = o.kind === 'client' ? UserIcon : Building2Icon;
              return (
                <li key={`${o.kind}-${o.id}`}>
                  <button
                    type='button'
                    onClick={() => pick(o)}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-none',
                      i === 0 && 'bg-neutral-50',
                    )}
                  >
                    <Icon
                      className='size-4 shrink-0 text-neutral-400'
                      aria-hidden
                    />
                    <span className='min-w-0 flex-1 truncate font-medium text-neutral-900'>
                      {o.name}
                    </span>
                    <span className='text-xs text-neutral-400'>
                      {o.kind === 'client' ? 'Client' : 'Business'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
