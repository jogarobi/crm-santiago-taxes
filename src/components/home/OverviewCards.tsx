'use client';

import {
  CalendarDaysIcon,
  DollarSignIcon,
  FileTextIcon,
  UsersIcon,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useDashboardOverview } from '@/hooks/use-dashboard';
import { Card, IconBadge, type Tone } from '@/components/home/ui';
import { cn } from '@/lib/utils';

export function money(cents: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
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
  subTone?: 'good' | 'warn' | 'muted';
  loading: boolean;
}) {
  return (
    <Card className='flex flex-col gap-3'>
      <div className='flex items-center gap-2.5'>
        <IconBadge tone={tone} size='sm'>
          {icon}
        </IconBadge>
        <span className='text-sm text-neutral-600'>{label}</span>
      </div>
      {loading ? (
        <Skeleton className='h-8 w-24' />
      ) : (
        <p className='text-[28px] leading-none font-semibold tracking-tight text-neutral-900'>
          {value}
        </p>
      )}
      <p
        className={cn(
          'min-h-4 text-xs',
          subTone === 'good' && 'text-emerald-700',
          subTone === 'warn' && 'text-amber-700',
          (!subTone || subTone === 'muted') && 'text-neutral-500',
        )}
      >
        {loading ? '' : sub}
      </p>
    </Card>
  );
}

/** Month-level numbers: clients, today's appointments, returns, money. */
export function OverviewCards() {
  const { data, isLoading } = useDashboardOverview();
  const loading = isLoading || !data;

  return (
    <div className='grid grid-cols-2 gap-4 xl:grid-cols-4'>
      <Stat
        loading={loading}
        tone='purple'
        icon={<UsersIcon size={15} />}
        label='Clients'
        value={data?.clients.total.toLocaleString()}
        sub={data && `+${data.clients.newThisMonth} this month`}
        subTone='good'
      />
      <Stat
        loading={loading}
        tone='blue'
        icon={<CalendarDaysIcon size={15} />}
        label='Appointments today'
        value={data?.appointmentsToday.total}
        sub={
          data &&
          (data.appointmentsToday.unconfirmed > 0
            ? `${data.appointmentsToday.unconfirmed} unconfirmed`
            : 'All confirmed')
        }
        subTone={
          data && data.appointmentsToday.unconfirmed > 0 ? 'warn' : 'muted'
        }
      />
      <Stat
        loading={loading}
        tone='amber'
        icon={<FileTextIcon size={15} />}
        label='Returns in progress'
        value={data?.returns.inProgress}
        sub={
          data &&
          (data.returns.waitingDocs > 0
            ? `${data.returns.waitingDocs} waiting on documents`
            : 'None waiting on documents')
        }
        subTone={data && data.returns.waitingDocs > 0 ? 'warn' : 'muted'}
      />
      <Stat
        loading={loading}
        tone='green'
        icon={<DollarSignIcon size={15} />}
        label='Collected this month'
        value={
          !data?.canSeePayments ? (
            <span className='text-base font-normal text-neutral-400'>
              Hidden
            </span>
          ) : data.collectedMonth ? (
            money(
              data.collectedMonth.collected.cents,
              data.collectedMonth.collected.currency,
            )
          ) : (
            <span className='text-base font-normal text-neutral-400'>
              Unavailable
            </span>
          )
        }
        sub={
          data?.collectedMonth && data.collectedMonth.pending.cents > 0
            ? `${money(data.collectedMonth.pending.cents, data.collectedMonth.pending.currency)} pending`
            : undefined
        }
        subTone='muted'
      />
    </div>
  );
}
