'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarClockIcon, ChevronRightIcon } from 'lucide-react';
import { ServiceBadge } from '@/components/ServiceBadge';
import { StatusBadge } from '@/components/StatusBadge';
import { AppointmentDetailsDialog } from '@/components/AppointmentDetailsDialog';
import { useAppointments } from '@/hooks/use-appointments';
import { getRelativeDate } from '@/lib/utils/string';
import type { Appointment } from '@/lib/types/appointment';

const CANCELLED = /^CANCELLED|DECLINED/;

/**
 * The client's upcoming appointments, soonest first. Renders nothing when
 * there are none. Each one opens the appointment details.
 */
export function UpcomingAppointments({ accountId }: { accountId: number }) {
  const { data } = useAppointments({ accountId });
  const [open, setOpen] = useState<Appointment | null>(null);
  // Fixed at mount: "upcoming" doesn't need to tick while the page is open.
  const [now] = useState(() => Date.now());
  const upcoming = (data ?? [])
    .filter(
      (a) =>
        a.startAt &&
        new Date(a.startAt).getTime() >= now &&
        !CANCELLED.test(a.status ?? ''),
    )
    .sort((a, b) => a.startAt!.localeCompare(b.startAt!));

  if (upcoming.length === 0) return null;

  return (
    <section aria-labelledby='upcoming-appointments'>
      <h4
        id='upcoming-appointments'
        className='mb-1.5 text-xs font-medium tracking-wide text-neutral-500 uppercase'
      >
        Upcoming
      </h4>
      <ul className='flex flex-col gap-1.5'>
        {upcoming.map((a) => {
          const start = new Date(a.startAt!);
          const relative = getRelativeDate(a.startAt!);
          return (
            <li key={a.id}>
              <button
                type='button'
                onClick={() => setOpen(a)}
                className='flex w-full cursor-pointer items-center gap-3 rounded-lg bg-sky-50/70 px-3 py-2.5 text-left ring-1 ring-sky-100 hover:bg-sky-50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
              >
                <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-sky-600'>
                  <CalendarClockIcon className='size-4' aria-hidden />
                </span>
                <span className='min-w-0 flex-1'>
                  <span className='block text-sm font-medium text-neutral-900'>
                    {relative === 'Today' || relative === 'Tomorrow'
                      ? relative
                      : format(start, 'EEE, MMM d')}{' '}
                    · {format(start, 'h:mm a')}
                  </span>
                  {a.service && (
                    <span className='mt-0.5 block'>
                      <ServiceBadge name={a.service} variant='dot' />
                    </span>
                  )}
                </span>
                {a.status && <StatusBadge kind='appointment' status={a.status} />}
                <ChevronRightIcon
                  className='size-4 shrink-0 text-neutral-400'
                  aria-hidden
                />
              </button>
            </li>
          );
        })}
      </ul>
      <AppointmentDetailsDialog
        appointment={open}
        open={open !== null}
        onOpenChange={(o) => !o && setOpen(null)}
      />
    </section>
  );
}
