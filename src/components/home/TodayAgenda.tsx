'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useDayStats } from '@/hooks/use-dashboard';
import { serviceColor } from '@/lib/service-colors';
import { Card, Pill, ServiceDot } from '@/components/home/ui';

function statusPill(status: string) {
  if (status === 'ACCEPTED') return <Pill tone='green'>Confirmed</Pill>;
  if (status === 'PENDING') return <Pill tone='amber'>Unconfirmed</Pill>;
  if (status === 'NO_SHOW') return <Pill tone='red'>No-show</Pill>;
  return <Pill>{status.toLowerCase().replace(/_/g, ' ')}</Pill>;
}

/** Today's appointments with a colored bar per service. */
export function TodayAgenda() {
  const { data, isLoading } = useDayStats(new Date());
  const items = data?.agenda ?? [];
  const services = Array.from(
    new Set(items.map((i) => i.service).filter(Boolean)),
  ) as string[];

  return (
    <Card className='flex flex-col gap-3'>
      <div className='flex items-center justify-between'>
        <h2 className='font-semibold text-neutral-900'>Today&apos;s agenda</h2>
        <Link
          href='/appointments'
          className='text-sm text-purple hover:underline'
        >
          View all
        </Link>
      </div>

      {isLoading ? (
        <div className='flex flex-col gap-3'>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className='h-12 w-full' />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className='flex flex-col items-center gap-2 py-8 text-sm text-neutral-500'>
          <CalendarIcon className='size-6 text-neutral-300' />
          No appointments today.
        </div>
      ) : (
        <ul className='divide-y divide-neutral-100'>
          {items.map((a) => (
            <li key={a.id} className='flex items-center gap-4 py-3'>
              <span className='w-16 shrink-0 text-sm text-neutral-500 tabular-nums'>
                {format(new Date(a.startAt), 'h:mm a')}
              </span>
              <span
                className='h-9 w-1 shrink-0 rounded-full'
                style={{ backgroundColor: serviceColor(a.service) }}
              />
              <div className='min-w-0 flex-1'>
                {a.accountId ? (
                  <Link
                    href={`/clients/${a.accountId}`}
                    className='block truncate font-medium text-neutral-900 hover:text-purple'
                  >
                    {a.accountName}
                  </Link>
                ) : (
                  <span className='block truncate font-medium text-neutral-900'>
                    {a.accountName}
                  </span>
                )}
                <span className='block truncate text-sm text-neutral-500'>
                  {[
                    a.service,
                    a.staffName && `with ${a.staffName.split(' ')[0]}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Appointment'}
                </span>
              </div>
              {statusPill(a.status)}
            </li>
          ))}
        </ul>
      )}

      {services.length > 0 && (
        <div className='flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs text-neutral-500'>
          {services.map((s) => (
            <span key={s} className='flex items-center gap-1.5'>
              <ServiceDot color={serviceColor(s)} />
              {s}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}
