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

/**
 * One list for the day: appointments (with their booking status) plus anyone
 * else seen (walk-ins, calls, case work). A client with both shows once, at
 * the appointment time, with the more informative status.
 */
function buildRows(data: DayStats): Row[] {
  const visits = new Map(data.visits.map((v) => [v.accountId, v]));
  const used = new Set<number>();
  const rows: Row[] = data.agenda.map((a: AgendaItem) => {
    const v = a.accountId !== null ? visits.get(a.accountId) : undefined;
    if (a.accountId !== null) used.add(a.accountId);
    const worked = v && v.statusKind !== 'appointment';
    return {
      key: `a-${a.id}`,
      time: a.startAt,
      accountId: a.accountId,
      name: a.accountName,
      isNew: v?.isNewClient ?? false,
      service: a.service ?? v?.service ?? null,
      staffName: a.staffName ?? v?.staffName ?? null,
      status: worked ? visitPill(v) : appointmentPill(a.status),
    };
  });
  for (const v of data.visits) {
    if (used.has(v.accountId)) continue;
    rows.push({
      key: `v-${v.accountId}`,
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
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  subTone?: 'warn' | 'muted';
  loading: boolean;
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
      {loading ? (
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
        {loading ? '' : sub}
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
}: {
  day: Date;
  onDayChange: (d: Date) => void;
}) {
  const colorFor = useServiceColor();
  const [period, setPeriod] = useState<Period>('day');
  const { data, isLoading } = useDayStats(day, period);
  const { data: paid, isLoading: paidLoading } = usePeriodCollected(
    day,
    period,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const rows = useMemo(() => (data ? buildRows(data) : []), [data]);
  const { start, end } = periodRange(day, period);
  const now = new Date();
  const current = start <= now && now <= end;
  const title = periodTitle(day, period, current);
  const isDay = period === 'day';
  // A day reads in time order; longer periods show the latest first.
  const shown = isDay ? rows : [...rows].reverse().slice(0, MAX_ROWS);
  const periodWord = isDay
    ? isToday(day)
      ? 'today'
      : 'this day'
    : `this ${period}`;
  const loading = isLoading || !data;
  const { data: month } = useMonthContext(day);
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
        </div>
      </div>

      <div className='grid grid-cols-2 gap-2.5 lg:grid-cols-4'>
        <Stat
          loading={loading}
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

      {loading ? (
        <div className='flex flex-col gap-2'>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className='h-12 w-full' />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className='py-6 text-center text-sm text-neutral-500'>
          No appointments or visits {periodWord}.
        </p>
      ) : (
        <ul className='divide-y divide-neutral-100'>
          {!isDay && rows.length > MAX_ROWS && (
            <li className='pb-2 text-xs text-neutral-500'>
              The {MAX_ROWS} most recent of {rows.length.toLocaleString()}{' '}
              appointments and visits {periodWord}
            </li>
          )}
          {shown.map((r) => (
            <li key={r.key} className='flex items-center gap-4 py-3'>
              <span className='w-16 shrink-0 text-sm text-neutral-500 tabular-nums'>
                {format(new Date(r.time), isDay ? 'h:mm a' : 'MMM d')}
              </span>
              <span
                className='h-9 w-1 shrink-0 rounded-full'
                style={{ backgroundColor: colorFor(r.service) }}
              />
              <div className='min-w-0 flex-1'>
                <div className='flex items-center gap-2'>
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
