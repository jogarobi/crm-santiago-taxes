'use client';

import { useEffect, useState } from 'react';
import { SearchIcon } from 'lucide-react';
import { openCommandPalette } from '@/components/CommandPalette';
import { cn } from '@/lib/utils';

/** A search-field look-alike that opens the Ctrl+K palette. */
export function SearchTrigger({
  className,
  size = 'default',
}: {
  className?: string;
  size?: 'default' | 'lg';
}) {
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    // navigator is only available after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent));
  }, []);

  return (
    <button
      type='button'
      onClick={openCommandPalette}
      className={cn(
        'flex w-full items-center gap-2 rounded-md border bg-white px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-neutral-50',
        size === 'lg' ? 'h-12 text-[15px]' : 'h-9',
        className
      )}
    >
      <SearchIcon className='size-4 shrink-0' />
      <span className='flex-1 truncate'>
        Search clients, businesses, phone, SSN last 4...
      </span>
      <kbd className='pointer-events-none hidden rounded border bg-muted px-1.5 font-mono text-[11px] font-medium sm:inline-block'>
        {isMac ? '⌘' : 'Ctrl'} K
      </kbd>
    </button>
  );
}
