'use client';

import { useEffect, useState } from 'react';
import { Loader2, SearchIcon, XIcon } from 'lucide-react';
import { useSearch } from '@/hooks/use-search';

export type PickedClient = { id: number; name: string };

/**
 * Search-as-you-type client picker backed by the global search (name, SSN
 * last 4, phone, email).
 */
export function ClientPicker({
  value,
  onChange,
}: {
  value: PickedClient | null;
  onChange: (client: PickedClient | null) => void;
}) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const { data, isFetching } = useSearch(query);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input), 200);
    return () => clearTimeout(timer);
  }, [input]);

  if (value) {
    return (
      <div className='flex items-center justify-between rounded-md border bg-neutral-50 px-3 py-2 text-sm'>
        <span className='font-medium'>{value.name}</span>
        <button
          type='button'
          onClick={() => onChange(null)}
          className='cursor-pointer text-neutral-400 hover:text-neutral-700'
          aria-label='Change client'
        >
          <XIcon size={16} />
        </button>
      </div>
    );
  }

  const clients = query.trim().length >= 2 ? (data?.clients ?? []) : [];

  return (
    <div className='flex flex-col gap-1'>
      <div className='relative'>
        <SearchIcon
          size={16}
          className='absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400'
        />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Search client by name, phone, SSN last 4...'
          className='w-full rounded-md border py-2 pr-8 pl-9 text-sm'
          autoFocus
        />
        {isFetching && (
          <Loader2 className='absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-neutral-400' />
        )}
      </div>
      {clients.length > 0 && (
        <ul className='max-h-56 overflow-y-auto rounded-md border bg-white'>
          {clients.map((c) => (
            <li key={c.id}>
              <button
                type='button'
                onClick={() => onChange({ id: c.id, name: c.name })}
                className='w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-purple/5'
              >
                <span className='font-medium'>{c.name}</span>
                {c.ssnLastFour && (
                  <span className='ml-2 text-xs text-neutral-500'>
                    SSN •{c.ssnLastFour}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
