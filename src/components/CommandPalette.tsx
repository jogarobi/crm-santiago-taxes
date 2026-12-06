'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2Icon, FlagIcon, Loader2, UserIcon } from 'lucide-react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useSearch } from '@/hooks/use-search';
import { ServiceBadge } from '@/components/ServiceBadge';
import { fmtDate } from '@/lib/dates';
import type {
  SearchBusinessResult,
  SearchClientResult,
} from '@/lib/types/search';

const OPEN_EVENT = 'command-palette:open';

/** Opens the global search palette from anywhere in the app. */
export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function formatPhone(value: string | null): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 10) return value;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function tasksLabel(count: number): string | null {
  if (count === 0) return null;
  return `${count} open task${count === 1 ? '' : 's'}`;
}

function clientStatus(c: SearchClientResult): string {
  const parts = [
    tasksLabel(c.openTasks),
    c.nextAppointmentAt ? `next appt ${fmtDate(c.nextAppointmentAt)}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Nothing open';
}

/** Up to two open-case service badges, then "+n". */
function OpenCases({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return (
    <span className='flex items-center gap-1'>
      {names.slice(0, 2).map((n, i) => (
        <ServiceBadge key={`${n}-${i}`} name={n} className='max-w-36' />
      ))}
      {names.length > 2 && (
        <span className='text-xs text-muted-foreground'>
          +{names.length - 2}
        </span>
      )}
    </span>
  );
}

function businessHref(b: SearchBusinessResult): string {
  return b.accountId
    ? `/clients/${b.accountId}/businesses/${b.id}`
    : '/businesses';
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input), 200);
    return () => clearTimeout(timer);
  }, [input]);

  const { data, isFetching } = useSearch(query);
  const term = query.trim();
  const clients = term.length >= 2 ? (data?.clients ?? []) : [];
  const businesses = term.length >= 2 ? (data?.businesses ?? []) : [];

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setInput('');
      setQuery('');
    }
  };

  const go = (href: string) => {
    handleOpenChange(false);
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className='overflow-hidden p-0 sm:max-w-xl'
        showCloseButton={false}
      >
        <DialogHeader className='sr-only'>
          <DialogTitle>Search</DialogTitle>
          <DialogDescription>
            Search clients and businesses by name, SSN last 4, phone, email or
            EIN.
          </DialogDescription>
        </DialogHeader>
        {/* Results are already filtered and ranked by the server. */}
        <Command
          shouldFilter={false}
          className='[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]]:px-2 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-2.5'
        >
          <CommandInput
            value={input}
            onValueChange={setInput}
            placeholder='Name, SSN last 4, phone, email, business or EIN...'
          />
          <CommandList className='max-h-[420px]'>
            {term.length < 2 ? (
              <div className='py-6 text-center text-sm text-muted-foreground'>
                Type at least 2 characters to search.
              </div>
            ) : isFetching && !data ? (
              <div className='flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground'>
                <Loader2 className='size-4 animate-spin' />
                Searching...
              </div>
            ) : (
              <CommandEmpty>No results for &quot;{term}&quot;.</CommandEmpty>
            )}

            {clients.length > 0 && (
              <CommandGroup heading='Clients'>
                {clients.map((c) => (
                  <CommandItem
                    key={`client-${c.id}`}
                    value={`client-${c.id}`}
                    onSelect={() => go(`/clients/${c.id}`)}
                  >
                    <UserIcon className='text-muted-foreground' />
                    <div className='flex min-w-0 flex-1 flex-col'>
                      <div className='flex items-center gap-2'>
                        <span className='truncate font-medium'>{c.name}</span>
                        {c.flag && (
                          <FlagIcon className='size-3.5! text-red-500' />
                        )}
                      </div>
                      <span className='truncate text-xs text-muted-foreground'>
                        {[
                          c.ssnLastFour ? `SSN •${c.ssnLastFour}` : null,
                          formatPhone(c.phone),
                          c.email,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                    <span className='flex shrink-0 flex-col items-end gap-1'>
                      <OpenCases names={c.openCases} />
                      <span className='text-xs text-muted-foreground'>
                        {c.openCases.length &&
                        !c.openTasks &&
                        !c.nextAppointmentAt
                          ? ''
                          : clientStatus(c)}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {businesses.length > 0 && (
              <CommandGroup heading='Businesses'>
                {businesses.map((b) => (
                  <CommandItem
                    key={`business-${b.id}`}
                    value={`business-${b.id}`}
                    onSelect={() => go(businessHref(b))}
                  >
                    <Building2Icon className='text-muted-foreground' />
                    <div className='flex min-w-0 flex-1 flex-col'>
                      <span className='truncate font-medium'>{b.name}</span>
                      {b.einLastFour && (
                        <span className='text-xs text-muted-foreground'>
                          EIN •{b.einLastFour}
                        </span>
                      )}
                    </div>
                    <span className='flex shrink-0 flex-col items-end gap-1'>
                      <OpenCases names={b.openCases} />
                      <span className='text-xs text-muted-foreground'>
                        {tasksLabel(b.openTasks) ??
                          (b.openCases.length ? '' : 'Nothing open')}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
