'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { PageHeader } from '@/components/PageHeader';
import {
  ArrowUpRightIcon,
  CalendarIcon,
  CheckCheckIcon,
  PlusIcon,
  StickyNoteIcon,
  UserPlusIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Link from 'next/link';
import { AppointmentDialog } from './AppointmentDialog';
import { CreateNoteDialog } from './CreateNoteDialog';
import { CreateClientDialog } from './CreateClientDialog';
import { CreateTaskDialog } from './CreateTaskDialog';
import { SearchTrigger } from './SearchTrigger';

export function AppHeader() {
  const router = useRouter();
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [createNoteDialogOpen, setCreateNoteDialogOpen] = useState(false);
  const [createClientDialogOpen, setCreateClientDialogOpen] = useState(false);
  const [createTaskDialogOpen, setCreateTaskDialogOpen] = useState(false);

  const handleClientCreated = (accountId: number) => {
    router.push(`/clients/${accountId}`);
  };

  return (
    <>
      <header className='grid grid-cols-[auto_minmax(0,1fr)_auto] xl:grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-3 px-4 pt-4 pb-3 sm:gap-x-3 sm:px-6 lg:px-10 lg:pt-8 lg:pb-4'>
        <SidebarTrigger />
        <PageHeader />
        <SearchTrigger className='col-span-full row-start-2 w-full xl:col-span-1 xl:col-start-3 xl:row-start-1 xl:w-72' />
        <div className='col-start-3 row-start-1 flex items-center gap-2 xl:col-start-4'>
          <Button asChild variant='outline' size='icon' className='sm:w-auto sm:px-3'>
            <Link
              href='https://online.taxslayerpro.com/'
              target='_blank'
              rel='noopener noreferrer'
              aria-label='Go to TaxSlayerPro'
            >
              <span className='hidden sm:inline'>TaxSlayerPro</span>
              <ArrowUpRightIcon />
            </Link>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline'>
                <span>New</span>
                <PlusIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuItem
                className='px-4 py-3 cursor-pointer'
                onClick={() => setCreateNoteDialogOpen(true)}
              >
                <StickyNoteIcon className='stroke-neutral-500' />
                <span className=' font-normal'>Create note</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className='px-4 py-3 cursor-pointer'
                onClick={() => setAppointmentDialogOpen(true)}
              >
                <CalendarIcon className='stroke-neutral-500' />
                <span className=' font-normal'>Schedule appointment</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className='px-4 py-3 cursor-pointer'
                onClick={() => setCreateClientDialogOpen(true)}
              >
                <UserPlusIcon className='stroke-neutral-500' />
                <span className=' font-normal'>Create client</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className='px-4 py-3 cursor-pointer'
                onClick={() => setCreateTaskDialogOpen(true)}
              >
                <CheckCheckIcon className='stroke-neutral-500' />
                <span className=' font-normal'>Create task</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <AppointmentDialog
        open={appointmentDialogOpen}
        onOpenChange={setAppointmentDialogOpen}
      />
      <CreateNoteDialog
        open={createNoteDialogOpen}
        onOpenChange={setCreateNoteDialogOpen}
      />
      <CreateClientDialog
        open={createClientDialogOpen}
        onOpenChange={setCreateClientDialogOpen}
        onSuccess={handleClientCreated}
      />
      <CreateTaskDialog
        open={createTaskDialogOpen}
        onOpenChange={setCreateTaskDialogOpen}
      />
    </>
  );
}
