'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { PageHeader } from '@/components/PageHeader';
import {
  ArrowUpRightIcon,
  CalendarIcon,
  BriefcaseIcon,
  MessageSquarePlusIcon,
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
import { LogTouchpointDialog } from './LogTouchpointDialog';
import { SearchTrigger } from './SearchTrigger';

export function AppHeader() {
  const router = useRouter();
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [createNoteDialogOpen, setCreateNoteDialogOpen] = useState(false);
  const [createClientDialogOpen, setCreateClientDialogOpen] = useState(false);
  const [createTaskDialogOpen, setCreateTaskDialogOpen] = useState(false);
  const [logTouchpointDialogOpen, setLogTouchpointDialogOpen] =
    useState(false);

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
                className='cursor-pointer px-4 py-3'
                onClick={() => setCreateTaskDialogOpen(true)}
              >
                <BriefcaseIcon className='stroke-neutral-500' />
                <span className='font-normal'>New work item</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className='cursor-pointer px-4 py-3'
                onClick={() => setLogTouchpointDialogOpen(true)}
              >
                <MessageSquarePlusIcon className='stroke-neutral-500' />
                <span className='font-normal'>Log touchpoint</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className='cursor-pointer px-4 py-3'
                onClick={() => setCreateNoteDialogOpen(true)}
              >
                <StickyNoteIcon className='stroke-neutral-500' />
                <span className='font-normal'>Add note</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className='cursor-pointer px-4 py-3'
                onClick={() => setAppointmentDialogOpen(true)}
              >
                <CalendarIcon className='stroke-neutral-500' />
                <span className='font-normal'>Book appointment</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className='cursor-pointer px-4 py-3'
                onClick={() => setCreateClientDialogOpen(true)}
              >
                <UserPlusIcon className='stroke-neutral-500' />
                <span className='font-normal'>New client</span>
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
      <LogTouchpointDialog
        open={logTouchpointDialogOpen}
        onOpenChange={setLogTouchpointDialogOpen}
      />
    </>
  );
}
