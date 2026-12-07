'use client';

import { useEffect, useState } from 'react';
import { Building2Icon, Loader2, SearchIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useAllBusinesses } from '@/hooks/use-businesses';

/** Search businesses and pick one to link a Square customer to. */
export function LinkBusinessDialog({
  open,
  onOpenChange,
  customerName,
  onSelect,
  isLinking,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName: string;
  onSelect: (businessId: number) => void;
  isLinking?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading } = useAllBusinesses(
    open
      ? { search: debounced || undefined, pageSize: 20, sortBy: 'name' }
      : undefined,
  );
  const businesses = data?.data ?? [];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setSearch('');
        onOpenChange(o);
      }}
    >
      <DialogContent className='max-w-lg'>
        <DialogHeader>
          <DialogTitle className='text-xl'>Link to a business</DialogTitle>
          <DialogDescription>
            Payments from {customerName} in Square will show under the business
            you pick.
          </DialogDescription>
        </DialogHeader>
        <div className='relative'>
          <SearchIcon className='absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400' />
          <Input
            placeholder='Search businesses…'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className='pl-9'
            autoFocus
          />
        </div>
        <div className='flex max-h-80 flex-col gap-1 overflow-y-auto'>
          {isLoading ? (
            <Loader2 className='mx-auto my-6 size-5 animate-spin text-neutral-400' />
          ) : businesses.length === 0 ? (
            <p className='py-6 text-center text-sm text-neutral-500'>
              No businesses found.
            </p>
          ) : (
            businesses.map((b) => (
              <button
                key={b.id}
                type='button'
                disabled={isLinking}
                onClick={() => onSelect(b.id)}
                className='flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-neutral-50 disabled:opacity-60'
              >
                <Building2Icon className='size-4 text-neutral-400' />
                <span className='font-medium text-neutral-900'>
                  {b.registeredName}
                </span>
                {b.ein && (
                  <span className='text-xs text-neutral-500'>
                    EIN ••{b.ein.slice(-4)}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
