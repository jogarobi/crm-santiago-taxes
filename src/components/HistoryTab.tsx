'use client';

import { useMemo, useState } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import {
  BriefcaseIcon,
  CalendarIcon,
  CreditCardIcon,
  Loader2,
  MailIcon,
  PhoneIcon,
  PlusIcon,
  SettingsIcon,
  StickyNoteIcon,
  UserIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useHistory } from '@/hooks/use-history';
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

const CATEGORY_LABELS: Record<HistoryCategory, string> = {
  work: 'Work',
  contact: 'Contact',
  note: 'Note',
  appointment: 'Appointment',
  payment: 'Payment',
  system: 'Change',
};

function EntryIcon({ entry }: { entry: HistoryEntry }) {
  const props = { size: 16, strokeWidth: 2.25 };
  if (entry.category === 'contact') {
    if (entry.typeIcon === 'Phone') return <PhoneIcon {...props} />;
    if (entry.typeIcon === 'Mail') return <MailIcon {...props} />;
    return <UserIcon {...props} />;
  }
  if (entry.category === 'note') return <StickyNoteIcon {...props} />;
  if (entry.category === 'appointment') return <CalendarIcon {...props} />;
  if (entry.category === 'payment') return <CreditCardIcon {...props} />;
  if (entry.category === 'work') return <BriefcaseIcon {...props} />;
  return <SettingsIcon {...props} />;
}

function initials(name: string | null): string {
  if (!name) return 'S';
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || 'S';
}

function dayLabel(d: Date): string {
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'EEEE, MMM d, yyyy');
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
  const isNote = entry.category === 'note';
  const label =
    entry.category === 'contact' && entry.typeName
      ? entry.typeName
      : CATEGORY_LABELS[entry.category];

  return (
    <li className='flex gap-3'>
      <div
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
          entry.staffName
            ? 'bg-purple/10 text-purple'
            : 'bg-neutral-100 text-neutral-500',
        )}
        title={entry.staffName ?? 'System'}
      >
        {entry.staffName ? (
          initials(entry.staffName)
        ) : (
          <SettingsIcon size={14} />
        )}
      </div>

      <div className='min-w-0 flex-1 border-b pb-4'>
        <div className='flex items-center gap-2 text-sm'>
          <span className='flex items-center gap-1.5 font-medium text-purple'>
            <EntryIcon entry={entry} />
            {label}
          </span>
          {entry.serviceName && (
            <Badge variant='secondary' className='font-normal'>
              {entry.serviceName}
            </Badge>
          )}
          <span className='ml-auto shrink-0 text-xs text-neutral-500'>
            {format(new Date(entry.occurredAt), 'h:mm a')}
          </span>
        </div>

        {isNote ? (
          <button
            type='button'
            onClick={() => setExpanded((e) => !e)}
            className='mt-1.5 block w-full text-left'
          >
            <p
              className={cn(
                'whitespace-pre-wrap text-[15px] text-neutral-800',
                !expanded && 'line-clamp-2',
              )}
            >
              {entry.body || entry.title}
            </p>
          </button>
        ) : (
          <p className='mt-1.5 text-[15px] text-neutral-800'>{entry.title}</p>
        )}

        <div className='mt-1.5 flex items-center gap-3 text-xs text-neutral-500'>
          <span>{entry.staffName ?? 'System'}</span>
          {isNote && onNoteClick && (
            <button
              type='button'
              onClick={() => onNoteClick(toNote(entry))}
              className='cursor-pointer text-purple hover:underline'
            >
              Open
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Unified, day-grouped timeline for a client or a business: work, contacts,
 * notes, appointments, payments and changes.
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
  /** Hide the category chips (for short, single-record timelines). */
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

  const groups = useMemo(() => {
    const entries = data?.pages.flatMap((p) => p.entries) ?? [];
    const byDay: { key: string; label: string; entries: HistoryEntry[] }[] = [];
    for (const entry of entries) {
      const d = new Date(entry.occurredAt);
      const key = format(d, 'yyyy-MM-dd');
      const last = byDay[byDay.length - 1];
      if (last?.key === key) last.entries.push(entry);
      else byDay.push({ key, label: dayLabel(d), entries: [entry] });
    }
    return byDay;
  }, [data]);

  return (
    <div className='rounded-xl border bg-white p-6'>
      <div className='mb-6 flex flex-wrap items-center gap-3'>
        {!hideFilters && (
          <div className='flex flex-wrap gap-2'>
            {FILTERS.map((f) => (
              <button
                key={f.label}
                type='button'
                onClick={() => setCategory(f.value)}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors',
                  category === f.value
                    ? 'border-purple bg-purple text-white'
                    : 'bg-white text-neutral-700 hover:bg-neutral-50',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
        <div className='ml-auto flex gap-2'>
          {onLogContact && (
            <Button
              variant='outline'
              className='cursor-pointer'
              onClick={onLogContact}
            >
              <span>Log contact</span>
              <PlusIcon />
            </Button>
          )}
          {onAddNote && (
            <Button className='cursor-pointer bg-purple' onClick={onAddNote}>
              <span>Add note</span>
              <PlusIcon />
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className='flex items-center justify-center py-12 text-sm text-neutral-600'>
          <Loader2 className='mr-2 size-5 animate-spin text-purple' />
          Loading history...
        </div>
      ) : isError ? (
        <p className='py-12 text-center text-neutral-500'>
          Couldn&apos;t load history. Try again.
        </p>
      ) : groups.length === 0 ? (
        <p className='py-12 text-center text-neutral-500'>Nothing here yet.</p>
      ) : (
        <div className='flex flex-col gap-7'>
          {groups.map((g) => (
            <section key={g.key}>
              <h4 className='mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-500'>
                {g.label}
              </h4>
              <ul className='flex flex-col gap-4'>
                {g.entries.map((entry) => (
                  <HistoryItem
                    key={entry.id}
                    entry={entry}
                    onNoteClick={onNoteClick}
                  />
                ))}
              </ul>
            </section>
          ))}

          {hasNextPage && (
            <div className='flex justify-center'>
              <Button
                variant='outline'
                className='cursor-pointer'
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage && <Loader2 className='animate-spin' />}
                Load more
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
