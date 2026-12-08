'use client';

import { differenceInCalendarDays, format } from 'date-fns';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useMonthContext } from '@/hooks/use-dashboard';
import { openWhatsNew } from '@/components/WhatsNew';

/** Next April 15 on or after today (federal filing deadline). */
function nextTaxDay(now: Date): Date {
  const thisYear = new Date(now.getFullYear(), 3, 15);
  return differenceInCalendarDays(thisYear, now) >= 0
    ? thisYear
    : new Date(now.getFullYear() + 1, 3, 15);
}

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomeGreeting() {
  const { data: me } = useCurrentUser();
  const now = new Date();
  const { data: month } = useMonthContext(now);
  const days = differenceInCalendarDays(nextTaxDay(now), now);
  const firstName = me?.name?.split(/[\s@]/)[0];

  return (
    <div>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <h1 className='text-2xl font-semibold tracking-tight text-neutral-900'>
          {greeting(now.getHours())}
          {firstName ? `, ${firstName}` : ''}
        </h1>
        <button
          type='button'
          className='cursor-pointer text-sm text-purple hover:underline'
          onClick={() => openWhatsNew(0)}
        >
          What&apos;s new
        </button>
      </div>
      <p className='mt-1 text-sm text-neutral-500'>
        {format(now, 'EEEE, MMMM d')}
        <span className='mx-1.5 text-neutral-300'>·</span>
        <span
          className={
            days <= 30
              ? 'font-medium text-rose-600'
              : 'font-medium text-amber-700'
          }
        >
          {days === 0 ? 'Tax day is today' : `${days} days until April 15`}
        </span>
        {month && (
          <>
            <span className='mx-1.5 text-neutral-300'>·</span>
            {month.clients.total.toLocaleString()} clients
            {month.clients.newInMonth > 0 && (
              <span className='text-emerald-700'>
                {' '}
                (+{month.clients.newInMonth} this month)
              </span>
            )}
          </>
        )}
      </p>
    </div>
  );
}
