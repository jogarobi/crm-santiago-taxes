'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  format,
  isSameMonth,
  isToday,
} from 'date-fns';
import {
  CalendarClockIcon,
  CalendarDaysIcon,
  FileTextIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DollarSignIcon,
  UsersIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import {
  periodRange,
  useDayStats,
  useMonthContext,
  usePeriodCollected,
  type Period,
} from '@/hooks/use-dashboard';
import { Segmented } from '@/components/ui/segmented';
import { useServiceColor } from '@/hooks/use-service-colors';
import { StatusBadge } from '@/components/StatusBadge';
import { useHistory } from '@/hooks/use-history';
import type { Note } from '@/lib/types/note';
import { look, splitTitle, toNote } from '@/components/HistoryTab';
import { NoteDetailDialog } from '@/components/NoteDetailDialog';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { cn } from '@/lib/utils';
import type { AgendaItem, DayVisit } from '@/lib/types/dashboard';
import {
  Card,
  IconBadge,
  Pill,
  ServiceDot,
  money,
  type Tone,
} from '@/components/home/ui';

function Stat({
  icon,
  tone,
  label,
  value,
  sub,
  subTone,
  loading,
  error,
  onRetry,
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  subTone?: 'warn' | 'muted';
  loading: boolean;
  /** The query failed: show a retry link instead of a skeleton. */
  error?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div className='flex flex-col gap-2 rounded-xl bg-neutral-50 px-4 py-3'>
      <div className='flex items-start gap-2'>
        <IconBadge tone={tone} size='sm'>
          {icon}
        </IconBadge>
        <span className='text-sm leading-tight text-balance text-neutral-600'>
          {label}
        </span>
      </div>
      {error ? (
        <p className='text-sm text-neutral-500'>
          Couldn&apos;t load.{' '}
          {onRetry && (
            <button
              type='button'
              className='cursor-pointer text-purple hover:underline'
              onClick={onRetry}
            >
              Retry
            </button>
          )}
        </p>
      ) : loading ? (
        <Skeleton className='h-7 w-16' />
      ) : (
        <p className='text-2xl leading-none font-semibold tracking-tight text-neutral-900'>
          {value}
        </p>
      )}
      <p
        className={cn(
          'min-h-4 truncate text-xs',
          subTone === 'warn'
            ? 'font-medium text-amber-700'
            : 'text-neutral-500',
        )}
      >
        {loading || error ? '' : sub}
      </p>
    </div>
  );
}

function Chips({
  items,
  dot,
}: {
  items: { name: string; count: number }[];
  dot?: boolean;
}) {
  const colorFor = useServiceColor();
  return (
    <>
      {items.map((i) => (
        <span
          key={i.name}
          className='flex items-center gap-1.5 rounded-full bg-neutral-50 px-2.5 py-0.5 text-xs text-neutral-700 ring-1 ring-neutral-200'
        >
          {dot && <ServiceDot color={colorFor(i.name)} />}
          {i.name}
          <span className='font-semibold'>{i.count}</span>
        </span>
      ))}
    </>
  );
}

/** Items shown before "Show all". */
const TIMELINE_PREVIEW = 8;

type TimelineFilter = 'all' | 'appointments' | 'activity';

const TIMELINE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'appointments', label: 'Appointments' },
  { value: 'activity', label: 'Activity' },
] as const;

type TimelineItem = {
  key: string;
  at: string;
  icon: React.ReactNode;
  iconClass: string;
  verb: string | null;
  text: string;
  party: { name: string; href: string | null; isNew?: boolean } | null;
  /** "with Ana" for appointments, "by Ana" for logged activity. */
  staff: string | null;
  trailing?: React.ReactNode;
  onOpen?: () => void;
};

/**
 * The period's appointments and everything the office logged (calls, notes,
 * work, payments) in one list, with an All / Appointments / Activity switch.
 * Each row opens what it's about: the work item, the note, or the profile.
 */
function Timeline({
  agenda,
  visits,
  from,
  to,
  isDay,
  periodWord,
  loading,
  error,
  onRetry,
}: {
  agenda: AgendaItem[];
  visits: DayVisit[];
  from: string;
  to: string;
  isDay: boolean;
  periodWord: string;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [expanded, setExpanded] = useState(false);
  const [taskId, setTaskId] = useState<number | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const history = useHistory({ from, to, limit: 50 });
  const { hasNextPage, fetchNextPage, isFetchingNextPage } = history;

  // Appointments have their own rows; skip their history entries.
  const entries = (history.data?.pages.flatMap((p) => p.entries) ?? []).filter(
    (e) => e.category !== 'appointment',
  );
  // History loads newest first, page by page. Until it's all loaded, leave
  // out appointments older than the oldest entry so the order stays right.
  const cutoff =
    hasNextPage && entries.length > 0
      ? new Date(entries[entries.length - 1].occurredAt).getTime()
      : null;
  const newClients = new Set(
    visits.filter((v) => v.isNewClient).map((v) => v.accountId),
  );

  const appointmentItems: TimelineItem[] = agenda
    .filter((a) => cutoff === null || new Date(a.startAt).getTime() >= cutoff)
    .map((a) => {
      const href = a.accountId ? `/clients/${a.accountId}` : null;
      return {
        key: `a-${a.id}`,
        at: a.startAt,
        icon: <CalendarClockIcon size={16} strokeWidth={2.25} />,
        iconClass: 'bg-indigo-50 text-indigo-600',
        verb: a.service ? 'Appointment' : null,
        text: a.service ?? 'Appointment',
        party: {
          name: a.accountName,
          href,
          isNew: a.accountId !== null && newClients.has(a.accountId),
        },
        staff: a.staffName && `with ${a.staffName.split(' ')[0]}`,
        trailing: <StatusBadge kind='appointment' status={a.status} />,
        // Unlinked bookings have no client to open; show the appointment.
        onOpen: () => router.push(href ?? `/appointments/${a.id}`),
      };
    });

  const activityItems: TimelineItem[] = entries.map((e) => {
    const { icon, className } = look(e);
    const [verb, text] = splitTitle(e);
    let onOpen: (() => void) | undefined;
    if (e.entity === 'task' && e.entityId !== null) {
      const id = e.entityId;
      onOpen = () => setTaskId(id);
    } else if (e.category === 'note') {
      onOpen = () => setNote(toNote(e));
    } else if (e.partyHref) {
      const href = e.partyHref;
      onOpen = () => router.push(href);
    }
    return {
      key: `h-${e.id}`,
      at: e.occurredAt,
      icon,
      iconClass: className,
      verb,
      text,
      party: e.partyName ? { name: e.partyName, href: e.partyHref } : null,
      staff: e.staffName && `by ${e.staffName.split(' ')[0]}`,
      onOpen,
    };
  });

  const items = [
    ...(filter !== 'activity' ? appointmentItems : []),
    ...(filter !== 'appointments' ? activityItems : []),
  ].sort((x, y) => {
    // Most recent first.
    return new Date(y.at).getTime() - new Date(x.at).getTime();
  });
  const shown = expanded ? items : items.slice(0, TIMELINE_PREVIEW);
  const moreToLoad = filter !== 'appointments' && hasNextPage;
  const count = (n: number, more = false) => (
    <span className='ml-1 text-xs tabular-nums opacity-70'>
      {n}
      {more ? '+' : ''}
    </span>
  );

  return (
    <section aria-label='Schedule and activity' className='flex flex-col gap-2'>
      <div className='flex flex-wrap items-center justify-between gap-2 border-b pb-2'>
        <h3 className='font-semibold text-neutral-900'>
          {isDay ? 'Schedule and activity' : 'Appointments and activity'}
        </h3>
        <Segmented
          label='Show'
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setExpanded(false);
          }}
          options={TIMELINE_FILTERS.map((o) => ({
            value: o.value,
            label: (
              <>
                {o.label}
                {o.value === 'appointments' && !loading && count(agenda.length)}
                {o.value === 'activity' &&
                  !history.isLoading &&
                  count(entries.length, hasNextPage)}
              </>
            ),
          }))}
        />
      </div>

      {error && filter !== 'activity' ? (
        <p className='py-6 text-center text-sm text-neutral-500'>
          Couldn&apos;t load {periodWord}.{' '}
          <button
            type='button'
            className='cursor-pointer text-purple hover:underline'
            onClick={onRetry}
          >
            Retry
          </button>
        </p>
      ) : (filter !== 'activity' && loading) ||
        (filter !== 'appointments' && history.isLoading) ? (
        <div className='flex flex-col gap-2'>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className='h-16 w-full' />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className='py-6 text-center text-sm text-neutral-500'>
          {filter === 'appointments'
            ? `No appointments ${periodWord}.`
            : filter === 'activity'
              ? `Nothing logged ${periodWord}.`
              : `No appointments or activity ${periodWord}.`}
        </p>
      ) : (
        <ul className='flex flex-col'>
          {shown.map((item) => (
            <TimelineRow key={item.key} item={item} isDay={isDay} />
          ))}
        </ul>
      )}

      {(items.length > TIMELINE_PREVIEW || (expanded && moreToLoad)) && (
        <Button
          variant='ghost'
          size='sm'
          className='self-start text-neutral-600'
          disabled={isFetchingNextPage}
          onClick={() => {
            if (expanded && moreToLoad) fetchNextPage();
            else setExpanded((v) => !v);
          }}
        >
          {!expanded
            ? `Show all${moreToLoad ? '' : ` ${items.length}`}`
            : moreToLoad
              ? 'Load more'
              : 'Show less'}
        </Button>
      )}

      <TaskSheet taskId={taskId} onOpenChange={(o) => !o && setTaskId(null)} />
      <NoteDetailDialog
        open={note !== null}
        onOpenChange={(o) => !o && setNote(null)}
        note={note}
      />
    </section>
  );
}

function TimelineRow({ item, isDay }: { item: TimelineItem; isDay: boolean }) {
  const d = new Date(item.at);
  const title = (
    <>
      {item.verb && <span className='font-semibold'>{item.verb}: </span>}
      {item.text}
    </>
  );
  return (
    <li
      className={cn(
        'group relative flex items-start gap-4 rounded-lg px-3 py-4',
        item.onOpen && 'hover:bg-neutral-50 focus-within:bg-neutral-50',
      )}
    >
      <span className='w-20 shrink-0 pt-1 text-sm leading-tight whitespace-nowrap text-neutral-500 tabular-nums'>
        {isDay ? (
          format(d, 'h:mm a')
        ) : (
          <>
            <span className='block font-medium text-neutral-700'>
              {format(d, 'MMM d')}
            </span>
            {format(d, 'h:mm a')}
          </>
        )}
      </span>
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full',
          item.iconClass,
        )}
      >
        {item.icon}
      </span>
      <div className='min-w-0 flex-1 pt-0.5'>
        {item.onOpen ? (
          <button
            type='button'
            onClick={item.onOpen}
            className='line-clamp-2 cursor-pointer text-left text-base leading-snug text-neutral-900 after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none group-focus-within:after:ring-2 group-focus-within:after:ring-ring/50'
          >
            {title}
          </button>
        ) : (
          <p className='line-clamp-2 text-base leading-snug text-neutral-900'>
            {title}
          </p>
        )}
        <p className='mt-1 flex min-w-0 items-center gap-1.5 text-sm text-neutral-500'>
          {item.party &&
            (item.party.href ? (
              <Link
                href={item.party.href}
                className='relative z-10 truncate font-medium text-neutral-700 hover:text-purple hover:underline'
              >
                {item.party.name}
              </Link>
            ) : (
              <span className='truncate font-medium text-neutral-700'>
                {item.party.name}
              </span>
            ))}
          {item.party?.isNew && <Pill tone='blue'>New</Pill>}
          {item.party && item.staff && <span aria-hidden>·</span>}
          {item.staff && <span className='shrink-0'>{item.staff}</span>}
        </p>
      </div>
      {item.trailing && <span className='shrink-0 pt-1'>{item.trailing}</span>}
      {item.onOpen && !item.trailing && (
        <ChevronRightIcon
          aria-hidden
          className='mt-2 size-4 shrink-0 text-neutral-300 opacity-0 transition-opacity group-hover:opacity-100'
        />
      )}
    </li>
  );
}

const PERIODS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;

function shift(day: Date, period: Period, n: number) {
  if (period === 'week') return addWeeks(day, n);
  if (period === 'month') return addMonths(day, n);
  if (period === 'year') return addYears(day, n);
  return addDays(day, n);
}

/** Heading for the period, e.g. "Today Dec 6", "This week Dec 6 – 12". */
function periodTitle(day: Date, period: Period, current: boolean) {
  const { start, end } = periodRange(day, period);
  switch (period) {
    case 'week':
      return {
        main: current ? 'This week' : 'Week',
        sub: `${format(start, 'MMM d')} – ${format(end, isSameMonth(start, end) ? 'd' : 'MMM d')}`,
      };
    case 'month':
      return current
        ? { main: 'This month', sub: format(day, 'MMMM') }
        : { main: format(day, 'MMMM'), sub: format(day, 'yyyy') };
    case 'year':
      return current
        ? { main: 'This year', sub: format(day, 'yyyy') }
        : { main: format(day, 'yyyy'), sub: '' };
    default:
      return {
        main: isToday(day) ? 'Today' : format(day, 'EEEE'),
        sub: format(day, 'MMM d'),
      };
  }
}

/**
 * A day, week, month or year at a glance, with navigation: numbers, the
 * period's appointments and logged activity in one list, and a service /
 * team breakdown.
 */
export function DayOverview({
  day,
  onDayChange,
}: {
  day: Date;
  onDayChange: (d: Date) => void;
}) {
  const [period, setPeriod] = useState<Period>('day');
  const { data, isLoading, isError, refetch } = useDayStats(day, period);
  const {
    data: paid,
    isLoading: paidLoading,
    isError: paidError,
    refetch: refetchPaid,
  } = usePeriodCollected(day, period);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { start, end } = periodRange(day, period);
  const now = new Date();
  const current = start <= now && now <= end;
  const title = periodTitle(day, period, current);
  const isDay = period === 'day';
  const periodWord = isDay
    ? isToday(day)
      ? 'today'
      : 'this day'
    : `this ${period}`;
  const loading = isLoading || !data;
  const {
    data: month,
    isError: monthError,
    refetch: refetchMonth,
  } = useMonthContext(day);
  const unconfirmed = (data?.agenda ?? []).filter(
    (a) => a.status === 'PENDING',
  ).length;

  return (
    <Card className='flex flex-col gap-4 p-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-1'>
          <Button
            variant='ghost'
            size='icon'
            aria-label={`Previous ${period}`}
            onClick={() => onDayChange(shift(day, period, -1))}
          >
            <ChevronLeftIcon />
          </Button>
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <button
                type='button'
                className='flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-lg font-semibold text-neutral-900 hover:bg-neutral-50'
              >
                {title.main}
                {title.sub && (
                  <span className='font-normal text-neutral-500'>
                    {title.sub}
                  </span>
                )}
                <CalendarDaysIcon className='size-4 text-neutral-400' />
              </button>
            </PopoverTrigger>
            <PopoverContent className='w-auto p-0' align='start'>
              <Calendar
                mode='single'
                selected={day}
                defaultMonth={day}
                onSelect={(d) => {
                  if (d) onDayChange(d);
                  setPickerOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
          <Button
            variant='ghost'
            size='icon'
            aria-label={`Next ${period}`}
            onClick={() => onDayChange(shift(day, period, 1))}
          >
            <ChevronRightIcon />
          </Button>
          {!current && (
            <Button
              variant='outline'
              size='sm'
              className='ml-1'
              onClick={() => onDayChange(new Date())}
            >
              Today
            </Button>
          )}
        </div>
        <Segmented
          label='Period'
          value={period}
          onChange={setPeriod}
          options={PERIODS}
        />
      </div>

      <div className='grid grid-cols-2 gap-2.5 lg:grid-cols-4'>
        <Stat
          loading={loading}
          error={isError}
          onRetry={() => refetch()}
          tone='blue'
          icon={<CalendarDaysIcon size={14} />}
          label='Appointments'
          value={data?.agenda.length}
          sub={
            unconfirmed > 0
              ? `${unconfirmed} unconfirmed`
              : data?.agenda.length
                ? 'All confirmed'
                : 'None booked'
          }
          subTone={unconfirmed > 0 ? 'warn' : 'muted'}
        />
        <Stat
          loading={loading}
          error={isError}
          onRetry={() => refetch()}
          tone='purple'
          icon={<UsersIcon size={14} />}
          label='People served'
          value={data?.peopleServed}
          sub={
            data &&
            [
              data.newClients > 0 && `${data.newClients.toLocaleString()} new`,
              data.servicesFinished > 0 && `${data.servicesFinished} finished`,
              isDay && month && `${month.servedInMonth} this month`,
            ]
              .filter(Boolean)
              .join(' · ')
          }
        />
        <Stat
          loading={paidLoading || !paid}
          error={paidError}
          onRetry={() => refetchPaid()}
          tone='green'
          icon={<DollarSignIcon size={14} />}
          label='Collected'
          value={
            !paid?.canSeePayments ? (
              <span className='text-base font-normal text-neutral-400'>
                Hidden
              </span>
            ) : paid.collected ? (
              money(paid.collected.cents, paid.collected.currency)
            ) : (
              <span className='text-base font-normal text-neutral-400'>
                Unavailable
              </span>
            )
          }
          sub={
            !isDay
              ? paid?.collected &&
                `${paid.collected.payments.toLocaleString()} payment${paid.collected.payments === 1 ? '' : 's'}`
              : month?.collectedMonth &&
                `${money(month.collectedMonth.collected.cents, month.collectedMonth.collected.currency)} ${format(day, 'MMMM')}${
                  month.collectedMonth.pending.cents > 0
                    ? ` · ${money(month.collectedMonth.pending.cents, month.collectedMonth.pending.currency)} pending`
                    : ''
                }`
          }
        />
        <Stat
          loading={!month}
          error={monthError}
          onRetry={() => refetchMonth()}
          tone='amber'
          icon={<FileTextIcon size={14} />}
          label='Returns in progress'
          value={month?.returns.inProgress}
          sub={
            month &&
            (month.returns.waitingDocs > 0
              ? `${month.returns.waitingDocs} waiting on documents`
              : 'Open now')
          }
          subTone={month && month.returns.waitingDocs > 0 ? 'warn' : 'muted'}
        />
      </div>

      <Timeline
        agenda={data?.agenda ?? []}
        visits={data?.visits ?? []}
        from={start.toISOString()}
        to={end.toISOString()}
        isDay={isDay}
        periodWord={periodWord}
        loading={loading}
        error={isError}
        onRetry={() => refetch()}
      />

      {data && (data.byService.length > 0 || data.byStaff.length > 0) && (
        <div className='flex flex-wrap items-center gap-2 border-t pt-3'>
          <Chips items={data.byService} dot />
          {data.byService.length > 0 && data.byStaff.length > 0 && (
            <span className='mx-1 h-4 w-px bg-neutral-200' />
          )}
          <Chips
            items={data.byStaff.map((s) => ({
              ...s,
              name: s.name.split(' ')[0],
            }))}
          />
        </div>
      )}
    </Card>
  );
}
