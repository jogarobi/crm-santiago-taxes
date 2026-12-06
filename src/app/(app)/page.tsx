'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SearchTrigger } from '@/components/SearchTrigger';
import { HomeGreeting } from '@/components/home/HomeGreeting';
import { OverviewCards } from '@/components/home/OverviewCards';
import { TodayAgenda } from '@/components/home/TodayAgenda';
import { QuickActions } from '@/components/home/QuickActions';
import { TasksCard } from '@/components/home/TasksCard';
import { DayPanel } from '@/components/home/DayPanel';
import { StalledCases } from '@/components/home/StalledCases';
import { CreateClientDialog } from '@/components/CreateClientDialog';
import { AppointmentDialog } from '@/components/AppointmentDialog';
import { LogTouchpointDialog } from '@/components/LogTouchpointDialog';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';

type DialogKind = 'client' | 'appointment' | 'contact' | 'task';

export default function Home() {
  const router = useRouter();
  const [day, setDay] = useState(() => new Date());
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <HomeGreeting />
        <SearchTrigger className='w-full max-w-sm' />
      </div>

      <OverviewCards />

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-3'>
        <div className='min-w-0 lg:col-span-2'>
          <TodayAgenda />
        </div>
        <div className='flex min-w-0 flex-col gap-6'>
          <QuickActions
            onNewClient={() => setDialog('client')}
            onBook={() => setDialog('appointment')}
            onLogContact={() => setDialog('contact')}
          />
          <TasksCard onCreate={() => setDialog('task')} />
        </div>
      </div>

      <DayPanel
        day={day}
        onDayChange={setDay}
        onLogContact={() => setDialog('contact')}
      />

      <StalledCases />

      <CreateClientDialog
        open={dialog === 'client'}
        onOpenChange={close}
        onSuccess={(id) => router.push(`/clients/${id}`)}
      />
      <AppointmentDialog open={dialog === 'appointment'} onOpenChange={close} />
      <LogTouchpointDialog
        open={dialog === 'contact'}
        onOpenChange={close}
        defaultType='Call'
      />
      <CreateTaskDialog open={dialog === 'task'} onOpenChange={close} />
    </div>
  );
}
