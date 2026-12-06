'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import {
  ArrowDownToLineIcon,
  CreditCardIcon,
  DollarSignIcon,
  ReceiptIcon,
  RotateCcwIcon,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  RangePicker,
  rangeFromPreset,
  type RangeValue,
} from '@/components/RangePicker';
import { Card, IconBadge, money, type Tone } from '@/components/home/ui';
import { csvUrl, useSalesReport } from '@/hooks/use-payments';
import { useCurrentUser } from '@/hooks/use-current-user';
import { cn } from '@/lib/utils';
import type { SalesDay } from '@/lib/types/sales';

/** Single-series charts use one validated hue (dataviz validator: all pass). */
const SERIES = '#5b4bc4';
const GRID = '#ececec';
const AXIS = { fontSize: 12, fill: '#737373' };

type Bucket = {
  key: string;
  label: string;
  grossCents: number;
  netCents: number;
  payments: number;
};

/** Day buckets up to ~5 weeks, weeks up to ~4 months, months beyond. */
function bucketize(days: SalesDay[]): {
  unit: 'day' | 'week' | 'month';
  buckets: Bucket[];
} {
  const unit =
    days.length <= 35 ? 'day' : days.length <= 120 ? 'week' : 'month';
  const map = new Map<string, Bucket>();
  for (const d of days) {
    const date = parseISO(d.date);
    const start =
      unit === 'day'
        ? date
        : unit === 'week'
          ? startOfWeek(date, { weekStartsOn: 1 })
          : startOfMonth(date);
    const key = format(start, 'yyyy-MM-dd');
    const label =
      unit === 'month'
        ? format(start, 'MMM yyyy')
        : unit === 'week'
          ? `Wk of ${format(start, 'MMM d')}`
          : format(start, 'MMM d');
    const b = map.get(key) ?? {
      key,
      label,
      grossCents: 0,
      netCents: 0,
      payments: 0,
    };
    b.grossCents += d.grossCents;
    b.netCents += d.netCents;
    b.payments += d.payments;
    map.set(key, b);
  }
  return { unit, buckets: Array.from(map.values()) };
}

function compactMoney(cents: number) {
  const v = cents / 100;
  return v >= 1000
    ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}K`
    : `$${Math.round(v)}`;
}

function Tile({
  icon,
  tone,
  label,
  value,
  sub,
  loading,
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  loading: boolean;
}) {
  return (
    <Card className='flex flex-col gap-2'>
      <div className='flex items-center gap-2'>
        <IconBadge tone={tone} size='sm'>
          {icon}
        </IconBadge>
        <span className='text-sm text-neutral-600'>{label}</span>
      </div>
      {loading ? (
        <Skeleton className='h-7 w-24' />
      ) : (
        <p className='text-2xl leading-none font-semibold tracking-tight'>
          {value}
        </p>
      )}
      <p className='min-h-4 text-xs text-neutral-500'>{loading ? '' : sub}</p>
    </Card>
  );
}

function ChartCard({
  title,
  subtitle,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Table view of the same data (accessibility and exact values). */
  table?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card className='flex flex-col gap-4'>
      <div className='flex items-start justify-between gap-3'>
        <div>
          <h3 className='font-semibold text-neutral-900'>{title}</h3>
          {subtitle && <p className='text-xs text-neutral-500'>{subtitle}</p>}
        </div>
        {table && (
          <div className='flex rounded-lg border p-0.5 text-xs'>
            {(['chart', 'table'] as const).map((v) => (
              <button
                key={v}
                type='button'
                onClick={() => setView(v)}
                className={cn(
                  'cursor-pointer rounded-md px-2 py-0.5 capitalize',
                  view === v
                    ? 'bg-neutral-100 font-medium text-neutral-900'
                    : 'text-neutral-500',
                )}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>
      {view === 'table' && table ? table : children}
    </Card>
  );
}

const chartConfig = {
  gross: { label: 'Gross charged', color: SERIES },
  net: { label: 'Net sales (running total)', color: SERIES },
  cents: { label: 'Sales', color: SERIES },
} satisfies ChartConfig;

/** Square sales for a date range: totals, trend, what sold and who paid. */
export function SalesReport() {
  const { data: me } = useCurrentUser();
  const [range, setRange] = useState<RangeValue>(() =>
    rangeFromPreset('thisMonth'),
  );
  const { data, isLoading, isError, isFetching } = useSalesReport(
    range.from,
    range.to,
  );
  const loading = isLoading || !data;
  const currency = data?.currency ?? 'USD';
  const t = data?.totals;

  const { unit, buckets } = useMemo(() => bucketize(data?.days ?? []), [data]);
  const grossSeries = buckets.map((b) => ({
    label: b.label,
    gross: b.grossCents / 100,
  }));
  const netSeries = useMemo(
    () =>
      (data?.days ?? []).reduce<{ label: string; net: number }[]>((acc, d) => {
        const prev = acc.length ? acc[acc.length - 1].net : 0;
        acc.push({ label: format(parseISO(d.date), 'MMM d'), net: prev + d.netCents / 100 });
        return acc;
      }, []),
    [data]
  );
  const items = (data?.byItem ?? []).map((i) => ({
    ...i,
    value: i.cents / 100,
  }));
  const topCustomers = (data?.byCustomer ?? []).slice(0, 20);
  const maxCustomer = Math.max(1, ...topCustomers.map((c) => c.cents));

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <RangePicker value={range} onChange={setRange} />
        {(me?.role === 'owner' || me?.role === 'admin') && (
          <Button variant='outline' size='sm' asChild>
            <a href={csvUrl.sales(range.from, range.to)}>
              <ArrowDownToLineIcon /> Export daily CSV
            </a>
          </Button>
        )}
      </div>

      {isError && (
        <p className='rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800'>
          Couldn&apos;t load sales from Square. Try again in a moment.
        </p>
      )}

      <div
        className={cn(
          'grid grid-cols-2 gap-4 lg:grid-cols-4',
          isFetching && !isLoading && 'opacity-70',
        )}
      >
        <Tile
          loading={loading}
          tone='purple'
          icon={<DollarSignIcon size={14} />}
          label='Gross charged'
          value={t && money(t.grossCents, currency)}
          sub={t && `${t.payments.toLocaleString()} payments`}
        />
        <Tile
          loading={loading}
          tone='green'
          icon={<ReceiptIcon size={14} />}
          label='Net sales'
          value={t && money(t.netCents, currency)}
          sub='After refunds and Square fees'
        />
        <Tile
          loading={loading}
          tone='amber'
          icon={<RotateCcwIcon size={14} />}
          label='Refunds'
          value={t && money(t.refundCents, currency)}
          sub={
            t &&
            t.grossCents > 0 &&
            `${((t.refundCents / t.grossCents) * 100).toFixed(1)}% of gross`
          }
        />
        <Tile
          loading={loading}
          tone='blue'
          icon={<CreditCardIcon size={14} />}
          label='Average payment'
          value={t && money(t.averageCents, currency)}
          sub={t && `${money(t.feeCents, currency)} in fees`}
        />
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <ChartCard
          title={`Gross charged per ${unit}`}
          subtitle='Completed Square payments, before refunds and fees'
          table={
            <div className='max-h-72 overflow-y-auto'>
              <table className='w-full text-sm'>
                <thead className='text-left text-xs text-neutral-500'>
                  <tr>
                    <th className='py-1.5 font-medium capitalize'>{unit}</th>
                    <th className='py-1.5 text-right font-medium'>Payments</th>
                    <th className='py-1.5 text-right font-medium'>Gross</th>
                    <th className='py-1.5 text-right font-medium'>Net</th>
                  </tr>
                </thead>
                <tbody className='divide-y'>
                  {buckets.map((b) => (
                    <tr key={b.key}>
                      <td className='py-1.5'>{b.label}</td>
                      <td className='py-1.5 text-right tabular-nums'>
                        {b.payments}
                      </td>
                      <td className='py-1.5 text-right tabular-nums'>
                        {money(b.grossCents, currency)}
                      </td>
                      <td className='py-1.5 text-right tabular-nums'>
                        {money(b.netCents, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          }
        >
          {loading ? (
            <Skeleton className='h-64 w-full' />
          ) : (
            <ChartContainer config={chartConfig} className='h-64 w-full'>
              <BarChart
                data={grossSeries}
                margin={{ left: 4, right: 4, top: 8 }}
              >
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis
                  dataKey='label'
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS}
                  minTickGap={16}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS}
                  width={48}
                  tickFormatter={(v: number) => compactMoney(v * 100)}
                />
                <ChartTooltip
                  cursor={{ fill: '#f5f5f5' }}
                  content={
                    <ChartTooltipContent
                      formatter={(v) =>
                        money(Math.round(Number(v) * 100), currency)
                      }
                    />
                  }
                />
                <Bar
                  dataKey='gross'
                  fill='var(--color-gross)'
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ChartContainer>
          )}
        </ChartCard>

        <ChartCard
          title='Net sales over the period'
          subtitle='Running total after refunds and Square fees'
        >
          {loading ? (
            <Skeleton className='h-64 w-full' />
          ) : (
            <ChartContainer config={chartConfig} className='h-64 w-full'>
              <AreaChart
                data={netSeries}
                margin={{ left: 4, right: 12, top: 8 }}
              >
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis
                  dataKey='label'
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS}
                  minTickGap={24}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS}
                  width={48}
                  tickFormatter={(v: number) => compactMoney(v * 100)}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(v) =>
                        money(Math.round(Number(v) * 100), currency)
                      }
                    />
                  }
                />
                <Area
                  dataKey='net'
                  type='monotone'
                  stroke='var(--color-net)'
                  strokeWidth={2}
                  fill='var(--color-net)'
                  fillOpacity={0.1}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                />
              </AreaChart>
            </ChartContainer>
          )}
        </ChartCard>

        <ChartCard
          title='What sold'
          subtitle='Order line items, top 12'
          table={
            <table className='w-full text-sm'>
              <thead className='text-left text-xs text-neutral-500'>
                <tr>
                  <th className='py-1.5 font-medium'>Item</th>
                  <th className='py-1.5 text-right font-medium'>Qty</th>
                  <th className='py-1.5 text-right font-medium'>Sales</th>
                </tr>
              </thead>
              <tbody className='divide-y'>
                {items.map((i) => (
                  <tr key={i.name}>
                    <td className='py-1.5'>{i.name}</td>
                    <td className='py-1.5 text-right tabular-nums'>
                      {i.quantity}
                    </td>
                    <td className='py-1.5 text-right tabular-nums'>
                      {money(i.cents, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          {loading ? (
            <Skeleton className='h-64 w-full' />
          ) : items.length === 0 ? (
            <p className='py-16 text-center text-sm text-neutral-500'>
              No itemized orders in this period.
            </p>
          ) : (
            <ChartContainer
              config={chartConfig}
              className='w-full'
              style={{ height: Math.max(160, items.length * 34) }}
            >
              <BarChart
                data={items}
                layout='vertical'
                margin={{ left: 4, right: 64 }}
              >
                <XAxis type='number' hide />
                <YAxis
                  type='category'
                  dataKey='name'
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS}
                  width={150}
                />
                <ChartTooltip
                  cursor={{ fill: '#f5f5f5' }}
                  content={
                    <ChartTooltipContent
                      formatter={(v) =>
                        money(Math.round(Number(v) * 100), currency)
                      }
                    />
                  }
                />
                <Bar
                  dataKey='value'
                  name='cents'
                  fill='var(--color-cents)'
                  radius={[0, 4, 4, 0]}
                  maxBarSize={20}
                >
                  <LabelList
                    dataKey='value'
                    position='right'
                    className='fill-neutral-700 text-xs'
                    formatter={(v) => compactMoney(Number(v) * 100)}
                  />
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </ChartCard>

        <ChartCard
          title='Revenue by customer'
          subtitle='Top 20, net of refunds'
        >
          {loading ? (
            <Skeleton className='h-64 w-full' />
          ) : topCustomers.length === 0 ? (
            <p className='py-16 text-center text-sm text-neutral-500'>
              No payments in this period.
            </p>
          ) : (
            <ul className='flex max-h-80 flex-col gap-2 overflow-y-auto pr-1'>
              {topCustomers.map((c) => (
                <li
                  key={c.squareCustomerId ?? 'none'}
                  className='flex flex-col gap-1'
                >
                  <div className='flex items-center justify-between gap-3 text-sm'>
                    {c.accountId ? (
                      <Link
                        href={`/clients/${c.accountId}`}
                        className='truncate font-medium hover:text-purple'
                      >
                        {c.name}
                      </Link>
                    ) : (
                      <span className='truncate text-neutral-600'>
                        {c.name}
                      </span>
                    )}
                    <span className='shrink-0 tabular-nums'>
                      {money(c.cents, currency)}
                      <span className='ml-1.5 text-xs text-neutral-400'>
                        {c.payments} pmt{c.payments === 1 ? '' : 's'}
                      </span>
                    </span>
                  </div>
                  <span className='h-1.5 rounded-full bg-neutral-100'>
                    <span
                      className='block h-full rounded-full'
                      style={{
                        width: `${(c.cents / maxCustomer) * 100}%`,
                        backgroundColor: SERIES,
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
