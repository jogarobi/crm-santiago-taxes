'use client';

import { useMemo, useState } from 'react';
import { isToday, setHours, startOfDay } from 'date-fns';
import { useRouter } from 'next/navigation';
import { HomeGreeting } from '@/components/home/HomeGreeting';
import { DayOverview } from '@/components/home/DayOverview';
import { QuickActions } from '@/components/home/QuickActions';
import { TasksCard } from '@/components/home/TasksCard';
import { StalledCases } from '@/components/home/StalledCases';
import { CreateClientDialog } from '@/components/CreateClientDialog';
import { AppointmentDialog } from '@/components/AppointmentDialog';
import { LogTouchpointDialog } from '@/components/LogTouchpointDialog';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';

type DialogKind =
  | 'client'
  | 'appointment'
  | 'day-appointment'
  | 'contact'
  | 'task';

export default function Home() {
  const router = useRouter();
  const [day, setDay] = useState(() => new Date());
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const close = (open: boolean) => !open && setDialog(null);
  // Booked from the day view: start on the day being viewed (9 AM), unless
  // that's today. Memoized: the dialog re-applies it whenever it changes.
  const bookAt = useMemo(
    () =>
      dialog === 'day-appointment' && !isToday(day)
        ? setHours(startOfDay(day), 9)
        : undefined,
    [dialog, day],
  );

  return (
    <div className='flex flex-col gap-6'>
      <HomeGreeting />

      <div className='grid grid-cols-1 items-start gap-6 lg:grid-cols-3'>
        <div className='min-w-0 lg:col-span-2'>
          <DayOverview
            day={day}
            onDayChange={setDay}
            onBook={() => setDialog('day-appointment')}
          />
        </div>
        <div className='flex min-w-0 flex-col gap-6'>
          <QuickActions
            onNewClient={() => setDialog('client')}
            onBook={() => setDialog('appointment')}
            onLogContact={() => setDialog('contact')}
          />
          <TasksCard onCreate={() => setDialog('task')} />
          <StalledCases />
        </div>
      </div>

      <CreateClientDialog
        open={dialog === 'client'}
        onOpenChange={close}
        onSuccess={(id) => router.push(`/clients/${id}`)}
      />
      <AppointmentDialog
        open={dialog === 'appointment' || dialog === 'day-appointment'}
        onOpenChange={close}
        selectedDateTime={bookAt}
      />
      <LogTouchpointDialog
        open={dialog === 'contact'}
        onOpenChange={close}
        defaultType='Call'
      />
      <CreateTaskDialog open={dialog === 'task'} onOpenChange={close} />
    </div>
  );
}
