'use client';

import { useState } from 'react';
import {
  differenceInCalendarDays,
  format,
  isToday,
  isYesterday,
} from 'date-fns';
import {
  BriefcaseIcon,
  CalendarIcon,
  CheckIcon,
  CreditCardIcon,
  Loader2,
  MailIcon,
  MessageCircleIcon,
  PhoneIcon,
  PlusIcon,
  SettingsIcon,
  StickyNoteIcon,
  UserIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHistory } from '@/hooks/use-history';
import { ServiceBadge } from '@/components/ServiceBadge';
import { cn } from '@/lib/utils';
import type { HistoryCategory, HistoryEntry } from '@/lib/types/history';
import type { Note } from '@/lib/types/note';

const FILTERS: { label: string; value: HistoryCategory | undefined }[] = [
  { label: 'All', value: undefined },
  { label: 'Work', value: 'work' },
  { label: 'Contacts', value: 'contact' },
  { label: 'Notes', value: 'note' },
  { label: 'Appointments', value: 'appointment' },
  { label: 'Payments', value: 'payment' },
];

type Look = { icon: React.ReactNode; className: string };

function look(entry: HistoryEntry): Look {
  const props = { size: 16, strokeWidth: 2.25 };
  switch (entry.category) {
    case 'work':
      return /complet|finished|done/i.test(entry.title)
        ? {
            icon: <CheckIcon {...props} />,
            className: 'bg-emerald-50 text-emerald-600',
          }
        : {
            icon: <BriefcaseIcon {...props} />,
            className: 'bg-purple/10 text-purple',
          };
    case 'contact':
      return {
        icon:
          entry.typeIcon === 'Phone' ? (
            <PhoneIcon {...props} />
          ) : entry.typeIcon === 'Mail' ? (
            <MailIcon {...props} />
          ) : entry.typeIcon === 'User' ? (
            <UserIcon {...props} />
          ) : (
            <MessageCircleIcon {...props} />
          ),
        className: 'bg-sky-50 text-sky-600',
      };
    case 'note':
      return {
        icon: <StickyNoteIcon {...props} />,
        className: 'bg-amber-50 text-amber-600',
      };
    case 'appointment':
      return {
        icon: <CalendarIcon {...props} />,
        className: 'bg-indigo-50 text-indigo-600',
      };
    case 'payment':
      return {
        icon: <CreditCardIcon {...props} />,
        className: 'bg-emerald-50 text-emerald-600',
      };
    default:
      return {
        icon: <SettingsIcon {...props} />,
        className: 'bg-neutral-100 text-neutral-500',
      };
  }
}

/** "Task completed: Request W-2s" → ["Task completed", "Request W-2s"]. */
function splitTitle(entry: HistoryEntry): [string | null, string] {
  if (entry.category === 'note') return ['Note', entry.body || entry.title];
  if (entry.category === 'contact')
    return [entry.typeName ?? 'Contact', entry.title];
  const i = entry.title.indexOf(': ');
  return i > 0 && i < 40
    ? [entry.title.slice(0, i), entry.title.slice(i + 2)]
    : [null, entry.title];
}

function when(iso: string): string {
  const d = new Date(iso);
  const time = format(d, 'h:mm a');
  if (isToday(d)) return `today ${time}`;
  if (isYesterday(d)) return `yesterday ${time}`;
  if (differenceInCalendarDays(new Date(), d) < 7)
    return format(d, 'EEE MMM d');
  return format(d, 'MMM d, yyyy');
}

function toNote(entry: HistoryEntry): Note {
  return {
    id: entry.id,
    accountId: entry.accountId,
    businessId: entry.businessId,
    content: entry.body,
    createdBy: entry.staffName ?? 'System',
    createdAt: entry.occurredAt,
    updatedBy: null,
    updatedAt: null,
  };
}

function HistoryItem({
  entry,
  onNoteClick,
}: {
  entry: HistoryEntry;
  onNoteClick?: (note: Note) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { icon, className } = look(entry);
  const [prefix, text] = splitTitle(entry);
  const long = entry.category === 'note' && text.length > 160;

  return (
    <li className='flex gap-3.5 py-4'>
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full',
          className,
        )}
      >
        {icon}
      </span>
      <div className='min-w-0 flex-1'>
        <p
          className={cn(
            'text-[15px] whitespace-pre-wrap text-neutral-800',
            long && !expanded && 'line-clamp-2',
          )}
        >
          {prefix && (
            <span className='font-semibold text-neutral-900'>{prefix}: </span>
          )}
          {text}
        </p>
        <p className='mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500'>
          <span>{entry.staffName?.split(' ')[0] ?? 'System'}</span>
          <span className='text-neutral-300'>·</span>
          <span>{when(entry.occurredAt)}</span>
          {(entry.caseName || entry.serviceName) && (
            <>
              <span className='text-neutral-300'>·</span>
              <ServiceBadge
                name={entry.caseName ?? entry.serviceName}
                variant='dot'
              />
            </>
          )}
          {long && (
            <button
              type='button'
              onClick={() => setExpanded((e) => !e)}
              className='ml-1 cursor-pointer text-purple hover:underline'
            >
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
          {entry.category === 'note' && onNoteClick && (
            <button
              type='button'
              onClick={() => onNoteClick(toNote(entry))}
              className='ml-1 cursor-pointer text-purple hover:underline'
            >
              Open
            </button>
          )}
        </p>
      </div>
    </li>
  );
}

/**
 * Unified timeline for a client, business, case or task: work, contacts,
 * notes, appointments, payments and changes, newest first.
 */
export function HistoryTab({
  accountId,
  businessId,
  caseId,
  taskId,
  hideFilters,
  onLogContact,
  onAddNote,
  onNoteClick,
}: {
  accountId?: number;
  businessId?: number;
  caseId?: number;
  taskId?: number;
  /** Hide the category filters (for short, single-record timelines). */
  hideFilters?: boolean;
  onLogContact?: () => void;
  onAddNote?: () => void;
  onNoteClick?: (note: Note) => void;
}) {
  const [category, setCategory] = useState<HistoryCategory | undefined>();
  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useHistory({ accountId, businessId, caseId, taskId, category });
  const entries = data?.pages.flatMap((p) => p.entries) ?? [];
  const standalone = !!(onLogContact || onAddNote);

  return (
    <div
      className={cn(
        standalone &&
          'rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs',
      )}
    >
      {(standalone || !hideFilters) && (
        <div className='flex flex-wrap items-center justify-between gap-3 border-b pb-3'>
          <div className='flex gap-2'>
            {onLogContact && (
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={onLogContact}
              >
                <PlusIcon /> Log contact
              </Button>
            )}
            {onAddNote && (
              <Button
                size='sm'
                className='cursor-pointer bg-purple'
                onClick={onAddNote}
              >
                <PlusIcon /> Add note
              </Button>
            )}
          </div>
          {!hideFilters && (
            <nav className='flex flex-wrap items-center text-sm'>
              {FILTERS.map((f, i) => (
                <span key={f.label} className='flex items-center'>
                  {i > 0 && <span className='mx-1.5 text-neutral-300'>·</span>}
                  <button
                    type='button'
                    onClick={() => setCategory(f.value)}
                    className={cn(
                      'cursor-pointer transition-colors',
                      category === f.value
                        ? 'font-semibold text-purple'
                        : 'text-neutral-500 hover:text-neutral-900',
                    )}
                  >
                    {f.label}
                  </button>
                </span>
              ))}
            </nav>
          )}
        </div>
      )}

      {isLoading ? (
        <div className='flex items-center justify-center py-12 text-sm text-neutral-600'>
          <Loader2 className='mr-2 size-5 animate-spin text-purple' />
          Loading history...
        </div>
      ) : isError ? (
        <p className='py-12 text-center text-neutral-500'>
          Couldn&apos;t load history. Try again.
        </p>
      ) : entries.length === 0 ? (
        <p className='py-12 text-center text-neutral-500'>Nothing here yet.</p>
      ) : (
        <>
          <ul className='divide-y divide-neutral-100'>
            {entries.map((entry) => (
              <HistoryItem
                key={entry.id}
                entry={entry}
                onNoteClick={onNoteClick}
              />
            ))}
          </ul>
          {hasNextPage && (
            <div className='flex justify-center pt-2'>
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage && <Loader2 className='animate-spin' />}
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
