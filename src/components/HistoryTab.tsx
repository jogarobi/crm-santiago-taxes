'use client';

import { useState, type ReactNode } from 'react';
import {
  differenceInCalendarDays,
  format,
  isToday,
  isYesterday,
} from 'date-fns';
import {
  BriefcaseIcon,
  Building2Icon,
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
  MessageSquarePlusIcon,
  UserIcon,
  LayersIcon,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHistory } from '@/hooks/use-history';
import { ServiceBadge } from '@/components/ServiceBadge';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AppointmentDetailsById } from '@/components/AppointmentDetailsDialog';
import {
  DateRangeMenu,
  type DateFilterValue,
} from '@/components/DateRangeMenu';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { TouchpointDetailDialog } from '@/components/TouchpointDetailDialog';
import type { HistoryCategory, HistoryEntry } from '@/lib/types/history';
import type { Note } from '@/lib/types/note';

type View =
  | 'all'
  | 'work'
  | 'notes'
  | 'touchpoints'
  | 'appointments'
  | 'payments';

const VIEWS: {
  value: View;
  label: string;
  icon: LucideIcon;
  categories?: HistoryCategory[];
}[] = [
  { value: 'all', label: 'All activity', icon: LayersIcon },
  { value: 'work', label: 'Work', icon: BriefcaseIcon, categories: ['work'] },
  { value: 'notes', label: 'Notes', icon: StickyNoteIcon, categories: ['note'] },
  {
    value: 'touchpoints',
    label: 'Touchpoints',
    icon: MessageCircleIcon,
    categories: ['contact'],
  },
  {
    value: 'appointments',
    label: 'Appointments',
    icon: CalendarIcon,
    categories: ['appointment'],
  },
  // Payments come live from Square; shown only when the page provides them.
  { value: 'payments', label: 'Payments', icon: CreditCardIcon },
];

type Look = { icon: React.ReactNode; className: string };

export function look(entry: HistoryEntry): Look {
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
export function splitTitle(entry: HistoryEntry): [string | null, string] {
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

export function toNote(entry: HistoryEntry): Note {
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
  onOpen,
  showBusiness,
}: {
  entry: HistoryEntry;
  onOpen?: () => void;
  /** Tag entries that belong to one of the client's businesses. */
  showBusiness?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { icon, className } = look(entry);
  const [prefix, text] = splitTitle(entry);
  const long = entry.category === 'note' && text.length > 160;
  const title = (
    <>
      {prefix && (
        <span className='font-semibold text-neutral-900'>{prefix}: </span>
      )}
      {text}
    </>
  );
  const titleClass = cn(
    'text-[15px] whitespace-pre-wrap text-neutral-800',
    // Clamp only when the text runs past two lines; long notes can expand.
    !(long && expanded) && 'line-clamp-2',
  );

  return (
    <li
      className={cn(
        'group relative -mx-3 flex gap-3.5 rounded-lg px-3 py-4',
        onOpen && 'hover:bg-neutral-50 focus-within:bg-neutral-50',
      )}
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full',
          className,
        )}
      >
        {icon}
      </span>
      <div className='min-w-0 flex-1'>
        {onOpen ? (
          <button
            type='button'
            onClick={onOpen}
            className={cn(
              titleClass,
              'block cursor-pointer text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none group-focus-within:after:ring-2 group-focus-within:after:ring-ring/50',
            )}
          >
            {title}
          </button>
        ) : (
          <p className={titleClass}>{title}</p>
        )}
        {entry.category !== 'note' && entry.body && (
          <p className='mt-1 border-l-2 border-neutral-200 pl-2 text-sm whitespace-pre-wrap text-neutral-700'>
            {entry.body}
          </p>
        )}
        <p className='mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-500'>
          <span>{entry.staffName?.split(' ')[0] ?? 'System'}</span>
          <span className='text-neutral-300'>·</span>
          <span>{when(entry.occurredAt)}</span>
          {showBusiness && entry.businessId !== null && entry.partyName && (
            <>
              <span className='text-neutral-300'>·</span>
              <span className='inline-flex items-center gap-1 text-neutral-600'>
                <Building2Icon className='size-3' aria-hidden />
                {entry.partyName}
              </span>
            </>
          )}
          {entry.serviceName && (
            <>
              <span className='text-neutral-300'>·</span>
              <ServiceBadge name={entry.serviceName} variant='dot' />
            </>
          )}
          {long && (
            <button
              type='button'
              onClick={() => setExpanded((e) => !e)}
              className='relative z-10 ml-1 cursor-pointer text-purple hover:underline'
            >
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </p>
      </div>
    </li>
  );
}

/**
 * Unified timeline for a client, business or work item: work, contacts,
 * notes, appointments, payments and changes, newest first.
 */
export function HistoryTab({
  accountId,
  businessId,
  taskId,
  hideFilters,
  onLogContact,
  onAddNote,
  onNewWork,
  onNoteClick,
  upcoming,
  payments,
  pageSize,
  hideLoadMore,
}: {
  accountId?: number;
  businessId?: number;
  taskId?: number;
  /** Hide the category filters (for short, single-record timelines). */
  hideFilters?: boolean;
  onLogContact?: () => void;
  onAddNote?: () => void;
  onNewWork?: () => void;
  onNoteClick?: (note: Note) => void;
  /** Pinned above the timeline in the All and Appointments views. */
  upcoming?: ReactNode;
  /** The Payments view's content; without it the view isn't offered. */
  payments?: ReactNode;
  /** Entries per page; "Load more" fetches the next page. */
  pageSize?: number;
  /** Preview mode: only the first page, no "Load more". */
  hideLoadMore?: boolean;
}) {
  const [view, setView] = useState<View>('all');
  // A client's history includes their businesses unless switched off.
  const [withBusinesses, setWithBusinesses] = useState(true);
  const [dates, setDates] = useState<DateFilterValue | null>(null);
  const views = VIEWS.filter((v) => v.value !== 'payments' || payments);
  const current = views.find((v) => v.value === view) ?? views[0];
  const includeBusinesses = accountId !== undefined && withBusinesses;
  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useHistory({
    accountId,
    businessId,
    taskId,
    category: current.categories,
    includeBusinesses,
    from: dates?.from,
    to: dates?.to,
    limit: pageSize,
  });
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const entries = data?.pages.flatMap((p) => p.entries) ?? [];
  const standalone = !!(onLogContact || onAddNote || onNewWork);
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  const [touchpoint, setTouchpoint] = useState<HistoryEntry | null>(null);

  /** What clicking an entry opens: its work item, note or appointment. */
  const opener = (entry: HistoryEntry): (() => void) | undefined => {
    const id = entry.entityId;
    // Inside a work item's own sheet, don't open sheets on top of it.
    if (entry.entity === 'task' && id !== null && taskId === undefined) {
      return () => setOpenTaskId(id);
    }
    if (entry.category === 'note' && onNoteClick) {
      return () => onNoteClick(toNote(entry));
    }
    if (entry.entity === 'appointment' && id !== null) {
      return () => setAppointmentId(String(id));
    }
    if (entry.category === 'contact') {
      return () => setTouchpoint(entry);
    }
    return undefined;
  };

  return (
    <div
      className={cn(
        standalone &&
          'rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs',
      )}
    >
      {(standalone || !hideFilters) && (
        <div className='flex flex-wrap items-center justify-between gap-3 border-b pb-3'>
          {/* Same buttons, order and style as Open work on Overview. */}
          <div className='flex flex-wrap items-center gap-2'>
            {onLogContact && (
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={onLogContact}
              >
                <MessageSquarePlusIcon /> Log touchpoint
              </Button>
            )}
            {onAddNote && (
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={onAddNote}
              >
                <StickyNoteIcon /> Add note
              </Button>
            )}
            {onNewWork && (
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={onNewWork}
              >
                <PlusIcon /> New work item
              </Button>
            )}
          </div>
          {!hideFilters && (
            <div className='flex flex-wrap items-center gap-4'>
              {accountId !== undefined && current.value !== 'payments' && (
                <label className='flex cursor-pointer items-center gap-2 text-sm text-neutral-600'>
                  <Switch
                    checked={withBusinesses}
                    onCheckedChange={setWithBusinesses}
                  />
                  Include their businesses
                </label>
              )}
              {current.value !== 'payments' && (
                <DateRangeMenu value={dates} onChange={setDates} />
              )}
              <Select
                value={current.value}
                onValueChange={(v) => setView(v as View)}
              >
                <SelectTrigger
                  size='sm'
                  aria-label='Show'
                  className='h-9 min-w-44 bg-white'
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align='end'>
                  {views.map((v) => (
                    <SelectItem key={v.value} value={v.value}>
                      <v.icon className='size-4 text-neutral-500' />
                      {v.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}

      {current.value === 'payments' && payments ? (
        <div className='pt-4'>{payments}</div>
      ) : (
        <>
      {upcoming && (current.value === 'all' || current.value === 'appointments') && (
        <div className='pt-4'>{upcoming}</div>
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
        <p className='py-12 text-center text-neutral-500'>
          {dates ? 'Nothing in this date range.' : 'Nothing here yet.'}
        </p>
      ) : (
        <>
          <ul className='divide-y divide-neutral-100'>
            {entries.map((entry) => (
              <HistoryItem
                key={entry.id}
                entry={entry}
                onOpen={opener(entry)}
                showBusiness={includeBusinesses}
              />
            ))}
          </ul>
          {hasNextPage && !hideLoadMore && (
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
        </>
      )}
      <AppointmentDetailsById
        id={appointmentId}
        onClose={() => setAppointmentId(null)}
      />
      <TouchpointDetailDialog
        entry={touchpoint}
        onClose={() => setTouchpoint(null)}
        onSaved={setTouchpoint}
      />
      {taskId === undefined && (
        <TaskSheet
          taskId={openTaskId}
          onOpenChange={(o) => !o && setOpenTaskId(null)}
        />
      )}
    </div>
  );
}
