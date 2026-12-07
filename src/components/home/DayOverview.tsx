'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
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
  CalendarDaysIcon,
  FileTextIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckSquareIcon,
  DollarSignIcon,
  MessageSquareIcon,
  PhoneIcon,
  PlusIcon,
  SettingsIcon,
  StickyNoteIcon,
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
import type { HistoryCategory, HistoryEntry } from '@/lib/types/history';
import { cn } from '@/lib/utils';
import type { AgendaItem, DayStats, DayVisit } from '@/lib/types/dashboard';
import {
  Card,
  IconBadge,
  Pill,
  ServiceDot,
  money,
  type Tone,
} from '@/components/home/ui';

type Row = {
  key: string;
  kind: 'appointment' | 'activity';
  time: string;
  accountId: number | null;
  name: string;
  isNew: boolean;
  service: string | null;
  staffName: string | null;
  status: React.ReactNode;
};

function appointmentPill(status: string) {
  return <StatusBadge kind='appointment' status={status} />;
}

function visitPill(v: DayVisit) {
  return v.statusKind === 'stage' ? (
    <StatusBadge kind='case' stage={v.statusLabel} closed={false} />
  ) : (
    <StatusBadge kind='visit' status={v.statusKind} />
  );
}

// Keep appointment times and booking statuses distinct from logged activity.
function buildRows(data: DayStats): Row[] {
  const visits = new Map(data.visits.map((v) => [v.accountId, v]));
  const used = new Set<number>();
  const rows: Row[] = data.agenda.map((a: AgendaItem) => {
    const v = a.accountId !== null ? visits.get(a.accountId) : undefined;
    if (a.accountId !== null) used.add(a.accountId);
    return {
      key: `a-${a.id}`,
      kind: 'appointment',
      time: a.startAt,
      accountId: a.accountId,
      name: a.accountName,
      isNew: v?.isNewClient ?? false,
      service: a.service,
      staffName: a.staffName,
      status: appointmentPill(a.status),
    };
  });
  for (const v of data.visits) {
    if (used.has(v.accountId)) continue;
    rows.push({
      key: `v-${v.accountId}`,
      kind: 'activity',
      time: v.time,
      accountId: v.accountId,
      name: v.accountName,
      isNew: v.isNewClient,
      service: v.service,
      staffName: v.staffName,
      status: visitPill(v),
    });
  }
  return rows.sort((a, b) => a.time.localeCompare(b.time));
}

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

const ACTIVITY_ICON: Record<HistoryCategory, React.ReactNode> = {
  work: <CheckSquareIcon size={14} />,
  contact: <PhoneIcon size={14} />,
  note: <StickyNoteIcon size={14} />,
  appointment: <CalendarDaysIcon size={14} />,
  payment: <DollarSignIcon size={14} />,
  system: <SettingsIcon size={14} />,
};

/** Rows shown before "Show more" in the day's activity list. */
const ACTIVITY_PREVIEW = 6;

/**
 * Everything the office logged that day: calls, notes, task and case work,
 * payments. Appointments are left out because the list above shows them.
 */
function DayActivity({ from, to }: { from: string; to: string }) {
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useHistory({ from, to, limit: 50 });
  const [expanded, setExpanded] = useState(false);
  const entries = (data?.pages.flatMap((p) => p.entries) ?? [])
    .filter((e) => e.category !== 'appointment')
    // Read the day in time order, like the appointments above.
    .reverse();
  const shown = expanded ? entries : entries.slice(0, ACTIVITY_PREVIEW);

  return (
    <section
      aria-label='Activity log'
      className='flex flex-col gap-2 rounded-lg bg-neutral-50 p-3 sm:p-4'
    >
      <h3 className='flex items-center gap-2 text-sm font-semibold text-neutral-900'>
        <MessageSquareIcon className='size-4 text-neutral-400' />
        Activity log
        {entries.length > 0 && (
          <span className='rounded-full bg-neutral-100 px-1.5 text-xs font-medium text-neutral-600 tabular-nums'>
            {entries.length}
            {hasNextPage ? '+' : ''}
          </span>
        )}
      </h3>
      {isLoading ? (
        <Skeleton className='h-10 w-full' />
      ) : entries.length === 0 ? (
        <p className='py-2 text-sm text-neutral-500'>
          Nothing logged this day.
        </p>
      ) : (
        <ul className='divide-y divide-neutral-100'>
          {shown.map((e) => (
            <ActivityRow key={e.id} entry={e} />
          ))}
        </ul>
      )}
      {(entries.length > ACTIVITY_PREVIEW || hasNextPage) && (
        <Button
          variant='ghost'
          size='sm'
          className='self-start text-neutral-500'
          disabled={isFetchingNextPage}
          onClick={() => {
            if (expanded && hasNextPage) fetchNextPage();
            else setExpanded((v) => !v);
          }}
        >
          {!expanded
            ? `Show all${hasNextPage ? '' : ` ${entries.length}`}`
            : hasNextPage
              ? 'Load more'
              : 'Show less'}
        </Button>
      )}
    </section>
  );
}

function ActivityRow({ entry: e }: { entry: HistoryEntry }) {
  const party = e.partyName && (
    <>
      {e.accountId && !e.businessId ? (
        <Link
          href={`/clients/${e.accountId}`}
          className='font-medium text-neutral-700 hover:text-purple'
        >
          {e.partyName}
        </Link>
      ) : (
        <span className='font-medium text-neutral-700'>{e.partyName}</span>
      )}
    </>
  );
  return (
    <li className='flex items-start gap-4 py-3'>
      <span className='w-16 shrink-0 whitespace-nowrap pt-0.5 text-sm text-neutral-500 tabular-nums'>
        {format(new Date(e.occurredAt), 'h:mm a')}
      </span>
      <span className='mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-500'>
        {ACTIVITY_ICON[e.category]}
      </span>
      <div className='min-w-0 flex-1'>
        <p className='line-clamp-2 text-base font-medium text-neutral-900'>
          {e.title}
        </p>
        <p className='truncate text-sm text-neutral-500'>
          {party}
          {party && e.staffName && ' · '}
          {e.staffName && `by ${e.staffName.split(' ')[0]}`}
        </p>
      </div>
    </li>
  );
}

const PERIODS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;

/** Longer periods list only the most recent rows. */
const MAX_ROWS = 10;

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
 * period's appointments and visits in one list, and a service / team
 * breakdown.
 */
export function DayOverview({
  day,
  onDayChange,
  onBook,
}: {
  day: Date;
  onDayChange: (d: Date) => void;
  /** Opens the booking dialog. */
  onBook?: () => void;
}) {
  const colorFor = useServiceColor();
  const [period, setPeriod] = useState<Period>('day');
  const { data, isLoading, isError, refetch } = useDayStats(day, period);
  const {
    data: paid,
    isLoading: paidLoading,
    isError: paidError,
    refetch: refetchPaid,
  } = usePeriodCollected(day, period);
  const [pickerOpen, setPickerOpen] = useState(false);
  const rows = useMemo(() => (data ? buildRows(data) : []), [data]);
  const { start, end } = periodRange(day, period);
  const now = new Date();
  const current = start <= now && now <= end;
  const title = periodTitle(day, period, current);
  const isDay = period === 'day';
  const appointments = rows.filter((row) => row.kind === 'appointment');
  const otherActivity = rows.filter((row) => row.kind === 'activity');
  // Daily logged events have their own feed. Longer periods show a client summary.
  const sections = [
    { label: 'Scheduled appointments', rows: appointments },
    ...(!isDay && otherActivity.length > 0
      ? [{ label: 'Clients without appointments', rows: otherActivity }]
      : []),
  ];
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
        <div className='flex items-center gap-3'>
          <Segmented
            label='Period'
            value={period}
            onChange={setPeriod}
            options={PERIODS}
          />
          <Link
            href='/appointments'
            className='text-sm text-purple hover:underline'
          >
            Calendar
          </Link>
          {onBook && (
            <Button size='sm' variant='soft' onClick={onBook}>
              <PlusIcon /> Book
            </Button>
          )}
        </div>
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

      {isError ? (
        <p className='py-6 text-center text-sm text-neutral-500'>
          Couldn&apos;t load {periodWord}.{' '}
          <button
            type='button'
            className='cursor-pointer text-purple hover:underline'
            onClick={() => refetch()}
          >
            Retry
          </button>
        </p>
      ) : loading ? (
        <div className='flex flex-col gap-2'>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className='h-12 w-full' />
          ))}
        </div>
      ) : (
        sections.map((section) => {
          const shown = isDay
            ? section.rows
            : section.rows.slice(-MAX_ROWS).reverse();
          return (
            <section key={section.label} aria-label={section.label}>
              <h3 className='flex items-center gap-2 border-b pb-2 text-sm font-semibold'>
                {section.label}
                <span className='rounded-full bg-neutral-100 px-1.5 text-xs font-medium text-neutral-600 tabular-nums'>
                  {section.rows.length}
                </span>
              </h3>
              {shown.length === 0 ? (
                <p className='py-4 text-sm text-neutral-600'>
                  No appointments {periodWord}.
                </p>
              ) : (
                <ul className='divide-y divide-neutral-100'>
                  {!isDay && section.rows.length > MAX_ROWS && (
                    <li className='py-2 text-xs text-neutral-600'>
                      Showing the {MAX_ROWS} most recent
                    </li>
                  )}
                  {shown.map((r) => (
                    <li
                      key={r.key}
                      className='flex items-center gap-2 py-3 sm:gap-3'
                    >
                      <span className='w-16 shrink-0 whitespace-nowrap text-sm text-neutral-500 tabular-nums'>
                        {format(new Date(r.time), isDay ? 'h:mm a' : 'MMM d')}
                      </span>
                      <span
                        className='h-9 w-1 shrink-0 rounded-full'
                        style={{ backgroundColor: colorFor(r.service) }}
                      />
                      <div className='min-w-0 flex-1'>
                        <div className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
                          {r.accountId ? (
                            <Link
                              href={`/clients/${r.accountId}`}
                              className='truncate font-medium text-neutral-900 hover:text-purple'
                            >
                              {r.name}
                            </Link>
                          ) : (
                            <span className='truncate font-medium text-neutral-900'>
                              {r.name}
                            </span>
                          )}
                          {r.isNew && <Pill tone='blue'>New</Pill>}
                        </div>
                        <span className='block truncate text-sm text-neutral-500'>
                          {[
                            r.service,
                            r.staffName && `with ${r.staffName.split(' ')[0]}`,
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </span>
                      </div>
                      {r.status}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}

      {isDay && (
        <DayActivity from={start.toISOString()} to={end.toISOString()} />
      )}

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
