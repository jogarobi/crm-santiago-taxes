'use client';

import Link from 'next/link';
import { addDays, format, isToday } from 'date-fns';
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DollarSignIcon,
  MessageSquarePlusIcon,
  UserPlusIcon,
  UsersIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useDayStats } from '@/hooks/use-dashboard';
import { serviceColor } from '@/lib/service-colors';
import { cn } from '@/lib/utils';
import type { DayVisit } from '@/lib/types/dashboard';
import {
  Card,
  IconBadge,
  Pill,
  ServiceDot,
  type Tone,
} from '@/components/home/ui';
import { money } from '@/components/home/OverviewCards';

function Tile({
  icon,
  tone,
  label,
  value,
  loading,
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  value: React.ReactNode;
  loading: boolean;
}) {
  return (
    <div className='flex items-center gap-3 rounded-xl bg-neutral-50 px-4 py-3'>
      <IconBadge tone={tone}>{icon}</IconBadge>
      <div>
        <p className='text-xs text-neutral-500'>{label}</p>
        {loading ? (
          <Skeleton className='mt-1 h-6 w-12' />
        ) : (
          <p className='text-xl font-semibold text-neutral-900'>{value}</p>
        )}
      </div>
    </div>
  );
}

function statusPill(v: DayVisit) {
  if (v.statusKind === 'finished') return <Pill tone='green'>Finished</Pill>;
  if (v.statusKind === 'appointment')
    return <Pill tone='blue'>Appointment</Pill>;
  if (v.statusKind === 'contact') return <Pill>Contact</Pill>;
  const label = v.statusLabel ?? 'In progress';
  return (
    <Pill tone={/doc|wait/i.test(label) ? 'amber' : 'purple'}>{label}</Pill>
  );
}

function Breakdown({
  title,
  items,
  dot,
}: {
  title: string;
  items: { name: string; count: number }[];
  dot?: boolean;
}) {
  if (items.length === 0) return null;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <div className='flex flex-col gap-2'>
      <p className='text-xs font-medium tracking-wide text-neutral-500 uppercase'>
        {title}
      </p>
      <div className='flex flex-wrap gap-2'>
        {items.map((i) => (
          <span
            key={i.name}
            className='relative flex items-center gap-2 overflow-hidden rounded-full border bg-white px-3 py-1 text-sm text-neutral-700'
          >
            {/* Faint fill shows relative volume at a glance. */}
            <span
              className='absolute inset-y-0 left-0 opacity-10'
              style={{
                width: `${(i.count / max) * 100}%`,
                backgroundColor: dot ? serviceColor(i.name) : '#5b4bc4',
              }}
            />
            {dot && <ServiceDot color={serviceColor(i.name)} />}
            <span className='relative'>{i.name}</span>
            <span className='relative font-semibold'>{i.count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Pick a day and see who was served, by service and by staff member. */
export function DayPanel({
  day,
  onDayChange,
  onLogContact,
}: {
  day: Date;
  onDayChange: (d: Date) => void;
  onLogContact: () => void;
}) {
  const { data, isLoading } = useDayStats(day);
  const loading = isLoading || !data;

  return (
    <Card className='flex flex-col gap-5 p-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            size='icon'
            aria-label='Previous day'
            onClick={() => onDayChange(addDays(day, -1))}
          >
            <ChevronLeftIcon />
          </Button>
          <h2 className='min-w-44 text-center text-lg font-semibold'>
            {isToday(day) ? 'Today · ' : ''}
            {format(day, 'EEE MMM d')}
          </h2>
          <Button
            variant='outline'
            size='icon'
            aria-label='Next day'
            onClick={() => onDayChange(addDays(day, 1))}
          >
            <ChevronRightIcon />
          </Button>
          <Input
            type='date'
            aria-label='Pick a day'
            className='ml-1 w-40'
            value={format(day, 'yyyy-MM-dd')}
            onChange={(e) =>
              e.target.value &&
              onDayChange(new Date(`${e.target.value}T12:00:00`))
            }
          />
          {!isToday(day) && (
            <Button
              variant='ghost'
              size='sm'
              onClick={() => onDayChange(new Date())}
            >
              Today
            </Button>
          )}
        </div>
        <Button
          variant='outline'
          className='cursor-pointer'
          onClick={onLogContact}
        >
          <MessageSquarePlusIcon /> Log contact
        </Button>
      </div>

      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <Tile
          loading={loading}
          tone='purple'
          icon={<UsersIcon size={16} />}
          label='People served'
          value={data?.peopleServed}
        />
        <Tile
          loading={loading}
          tone='blue'
          icon={<UserPlusIcon size={16} />}
          label='New clients'
          value={data?.newClients}
        />
        <Tile
          loading={loading}
          tone='green'
          icon={<CheckCircle2Icon size={16} />}
          label='Services finished'
          value={data?.servicesFinished}
        />
        <Tile
          loading={loading}
          tone='amber'
          icon={<DollarSignIcon size={16} />}
          label='Collected'
          value={
            !data?.canSeePayments ? (
              <span className='text-sm font-normal text-neutral-400'>
                Hidden
              </span>
            ) : data.collected ? (
              money(data.collected.cents, data.collected.currency)
            ) : (
              <span className='text-sm font-normal text-neutral-400'>
                Unavailable
              </span>
            )
          }
        />
      </div>

      {data && (
        <div className='grid gap-4 md:grid-cols-2'>
          <Breakdown title='By service' items={data.byService} dot />
          <Breakdown title='By team member' items={data.byStaff} />
        </div>
      )}

      {loading ? (
        <Skeleton className='h-40 w-full' />
      ) : data.visits.length === 0 ? (
        <p className='rounded-xl border border-dashed py-10 text-center text-sm text-neutral-500'>
          No one recorded for this day yet.
        </p>
      ) : (
        <div className='overflow-x-auto rounded-xl border'>
          <table className='w-full text-sm'>
            <thead className='bg-neutral-50 text-left text-xs text-neutral-500'>
              <tr>
                <th className='px-4 py-2.5 font-medium'>Time</th>
                <th className='px-4 py-2.5 font-medium'>Client</th>
                <th className='px-4 py-2.5 font-medium'>Service</th>
                <th className='px-4 py-2.5 font-medium'>Seen by</th>
                <th className='px-4 py-2.5 font-medium'>Status</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-neutral-100'>
              {data.visits.map((v) => (
                <tr key={v.accountId} className='hover:bg-neutral-50/60'>
                  <td className='px-4 py-2.5 whitespace-nowrap text-neutral-500 tabular-nums'>
                    {format(new Date(v.time), 'h:mm a')}
                  </td>
                  <td className='px-4 py-2.5'>
                    <Link
                      href={`/clients/${v.accountId}`}
                      className='font-medium text-neutral-900 hover:text-purple'
                    >
                      {v.accountName}
                    </Link>
                    {v.isNewClient && (
                      <Pill tone='blue' className='ml-2'>
                        New
                      </Pill>
                    )}
                  </td>
                  <td className='px-4 py-2.5'>
                    {v.service ? (
                      <span className='flex items-center gap-2 text-neutral-700'>
                        <ServiceDot color={serviceColor(v.service)} />
                        {v.service}
                      </span>
                    ) : (
                      <span className='text-neutral-400'>—</span>
                    )}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-2.5',
                      v.staffName ? 'text-neutral-700' : 'text-neutral-400',
                    )}
                  >
                    {v.staffName?.split(' ')[0] ?? '—'}
                  </td>
                  <td className='px-4 py-2.5'>{statusPill(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
