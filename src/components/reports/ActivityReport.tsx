'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import {
  ArrowDownToLineIcon,
  Building2Icon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  MessageSquareIcon,
  UserPlusIcon,
} from 'lucide-react';
import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import type { RangeValue } from '@/components/RangePicker';
import { Card } from '@/components/home/ui';
import { AXIS, ChartCard, SERIES, Tile } from '@/components/reports/parts';
import { useActivityStats, statsCsvUrl } from '@/hooks/use-stats';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useServiceColor } from '@/hooks/use-service-colors';

const TOP = 10;

const chartConfig = {
  count: { label: 'Count', color: SERIES },
} satisfies ChartConfig;

/** Top N plus an "Other" bar, so long tails don't crowd the chart. */
function topWithOther(items: { name: string; count: number }[]) {
  const top = items.slice(0, TOP);
  const rest = items.slice(TOP);
  return rest.length
    ? [
        ...top,
        {
          name: `Other (${rest.length})`,
          count: rest.reduce((s, i) => s + i.count, 0),
        },
      ]
    : top;
}

/** Ranked horizontal bars: readable names, value at the tip, one hue. */
function RankedBars({
  items,
  empty,
  serviceDots,
}: {
  items: { name: string; count: number }[];
  empty: string;
  serviceDots?: boolean;
}) {
  const colorFor = useServiceColor();
  if (items.length === 0) {
    return (
      <p className='py-14 text-center text-sm text-neutral-500'>{empty}</p>
    );
  }
  return (
    <ChartContainer
      config={chartConfig}
      className='w-full'
      style={{ height: Math.max(120, items.length * 34) }}
    >
      <BarChart data={items} layout='vertical' margin={{ left: 4, right: 48 }}>
        <XAxis type='number' hide />
        <YAxis
          type='category'
          dataKey='name'
          width={190}
          tickLine={false}
          axisLine={false}
          tick={({ x, y, payload }) => (
            <g transform={`translate(${x},${y})`}>
              {serviceDots && !String(payload.value).startsWith('Other (') && (
                <circle
                  cx={-182}
                  cy={0}
                  r={4}
                  fill={colorFor(String(payload.value))}
                />
              )}
              <text
                x={serviceDots ? -172 : -182}
                y={0}
                dy={4}
                textAnchor='start'
                fontSize={AXIS.fontSize}
                fill={AXIS.fill}
              >
                {String(payload.value).length > 26
                  ? `${String(payload.value).slice(0, 25)}…`
                  : String(payload.value)}
              </text>
            </g>
          )}
        />
        <ChartTooltip
          cursor={{ fill: '#f5f5f5' }}
          content={<ChartTooltipContent />}
        />
        <Bar
          dataKey='count'
          fill='var(--color-count)'
          radius={[0, 4, 4, 0]}
          maxBarSize={20}
          // Re-renders (service colors loading) restart the entry animation
          // and can leave bars undrawn; the ranking needs no motion.
          isAnimationActive={false}
        >
          <LabelList
            dataKey='count'
            position='right'
            className='fill-neutral-700 text-xs'
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

function CountTable({
  items,
  unit,
}: {
  items: { name: string; count: number }[];
  unit: string;
}) {
  return (
    <table className='w-full text-sm'>
      <thead className='text-left text-xs text-neutral-500'>
        <tr>
          <th className='py-1.5 font-medium'>Name</th>
          <th className='py-1.5 text-right font-medium capitalize'>{unit}</th>
        </tr>
      </thead>
      <tbody className='divide-y'>
        {items.map((i) => (
          <tr key={i.name}>
            <td className='py-1.5'>{i.name}</td>
            <td className='py-1.5 text-right tabular-nums'>{i.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Clients, appointments, contacts and tasks for the selected range. */
export function ActivityReport({ range }: { range: RangeValue }) {
  const { data, isLoading, isError, isFetching } = useActivityStats(
    range.from,
    range.to,
  );
  const { data: me } = useCurrentUser();
  // report:export (owner, admin); the server enforces it too.
  const canExport = me?.role === 'owner' || me?.role === 'admin';
  const loading = isLoading || !data;
  const countedFromLaunch = data && data.newClientsCountedFrom > range.from;

  return (
    <div
      className={
        isFetching && !isLoading
          ? 'flex flex-col gap-6 opacity-70'
          : 'flex flex-col gap-6'
      }
    >
      {isError && (
        <p className='rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800'>
          Couldn&apos;t load activity. Try again in a moment.
        </p>
      )}

      <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
        <Tile
          loading={loading}
          tone='purple'
          icon={<UserPlusIcon size={14} />}
          label='New clients'
          value={data?.newClients.toLocaleString()}
          sub={
            data &&
            `${data.totals.clients.toLocaleString()} total${
              countedFromLaunch
                ? ` · counted from ${format(new Date(data.newClientsCountedFrom), 'MMM d, yyyy')}`
                : ''
            }`
          }
        />
        <Tile
          loading={loading}
          tone='blue'
          icon={<CalendarDaysIcon size={14} />}
          label='Appointments'
          value={data?.appointments.toLocaleString()}
          sub='Not counting cancellations'
        />
        <Tile
          loading={loading}
          tone='amber'
          icon={<MessageSquareIcon size={14} />}
          label='Contacts logged'
          value={data?.contacts.toLocaleString()}
          sub='Calls, walk-ins, emails…'
        />
        <Tile
          loading={loading}
          tone='green'
          icon={<CheckCircle2Icon size={14} />}
          label='Tasks completed'
          value={data?.completedTasks.toLocaleString()}
          sub={
            data &&
            `${data.totals.businesses.toLocaleString()} businesses on file`
          }
        />
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <ChartCard
          title='Appointments by service'
          subtitle={`Top ${TOP}${(data?.appointmentsByService.length ?? 0) > TOP ? ' and the rest as Other' : ''}`}
          table={
            data && (
              <CountTable
                items={data.appointmentsByService}
                unit='appointments'
              />
            )
          }
        >
          {loading ? (
            <Skeleton className='h-64 w-full' />
          ) : (
            <RankedBars
              items={topWithOther(data.appointmentsByService)}
              empty='No appointments in this period.'
              serviceDots
            />
          )}
        </ChartCard>

        <ChartCard
          title='Contacts by type'
          subtitle='Logged calls, walk-ins and emails'
          table={
            data && <CountTable items={data.contactsByType} unit='contacts' />
          }
        >
          {loading ? (
            <Skeleton className='h-40 w-full' />
          ) : (
            <RankedBars
              items={data.contactsByType}
              empty='No contacts logged in this period.'
            />
          )}
        </ChartCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <Card className='flex flex-col gap-3'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <h3 className='font-semibold text-neutral-900'>New clients</h3>
              <p className='text-xs text-neutral-500'>
                Registered in this period
                {countedFromLaunch && ', from when the CRM started tracking'}
              </p>
            </div>
            {canExport && (
              <Button variant='outline' size='sm' asChild>
                <a href={statsCsvUrl('newClients', range.from, range.to)}>
                  <ArrowDownToLineIcon /> CSV
                </a>
              </Button>
            )}
          </div>
          {loading ? (
            <Skeleton className='h-10 w-24' />
          ) : (
            <p className='flex items-baseline gap-2'>
              <span className='text-4xl font-semibold tracking-tight'>
                {data.newClients}
              </span>
              <span className='text-sm text-neutral-500'>clients</span>
            </p>
          )}
          <Link href='/clients' className='text-sm text-purple hover:underline'>
            View all clients
          </Link>
        </Card>

        <Card className='flex flex-col gap-3'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <h3 className='font-semibold text-neutral-900'>
                Annual reports due this month
              </h3>
              <p className='text-xs text-neutral-500'>
                Businesses formed in {format(new Date(), 'MMMM')}
              </p>
            </div>
            {canExport && (data?.businessesDue.length ?? 0) > 0 && (
              <Button variant='outline' size='sm' asChild>
                <a href={statsCsvUrl('businessesDue', range.from, range.to)}>
                  <ArrowDownToLineIcon /> CSV
                </a>
              </Button>
            )}
          </div>
          {loading ? (
            <Skeleton className='h-20 w-full' />
          ) : data.businessesDue.length === 0 ? (
            <p className='py-4 text-sm text-neutral-500'>None this month.</p>
          ) : (
            <ul className='flex max-h-56 flex-col divide-y overflow-y-auto'>
              {data.businessesDue.map((b) => (
                <li
                  key={b.id}
                  className='flex items-center justify-between gap-3 py-2 text-sm'
                >
                  <span className='flex min-w-0 items-center gap-2'>
                    <Building2Icon className='size-4 shrink-0 text-neutral-400' />
                    {b.accountId ? (
                      <Link
                        href={`/clients/${b.accountId}/businesses/${b.id}`}
                        className='truncate font-medium hover:text-purple'
                      >
                        {b.name}
                      </Link>
                    ) : (
                      <span className='truncate'>{b.name}</span>
                    )}
                  </span>
                  {b.establishedAt && (
                    <span className='shrink-0 text-xs text-neutral-500'>
                      formed {format(new Date(b.establishedAt), 'MMM d, yyyy')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
