'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PlusIcon, UsersIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TasksList } from '@/components/TasksList';
import { openWhatsNew } from '@/components/WhatsNew';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';
import { useStaff } from '@/hooks/use-staff';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/ui/segmented';
import type { TaskScope } from '@/lib/types/task';

// "all" is everyone's work, optionally narrowed to one team member.
type View = 'all' | 'assigned' | 'created';

const VIEWS: { value: View; label: string }[] = [
  { value: 'assigned', label: 'Assigned to me' },
  { value: 'created', label: 'Created by me' },
  { value: 'all', label: 'All' },
];

const isStaffId = (v: string | null): v is string =>
  !!v && /^[1-9][0-9]*$/.test(v);

export default function TasksPage() {
  return (
    <Suspense fallback={<h1 className='text-2xl font-semibold'>Work</h1>}>
      <WorkPage />
    </Suspense>
  );
}

function WorkPage() {
  const params = useSearchParams();
  const staffParam = params.get('staff');
  const viewParam = params.get('view');
  const { data: staffData } = useStaff({ pageSize: 100 });
  // Default: your own work. A team member or "everyone" link opens All.
  const [view, setView] = useState<View>(
    viewParam === 'all' || viewParam === 'assigned' || viewParam === 'created'
      ? viewParam
      : staffParam === 'everyone' || isStaffId(staffParam)
        ? 'all'
        : 'assigned',
  );
  // One team member's work, within "All".
  const [member, setMember] = useState<string | null>(
    isStaffId(staffParam) ? staffParam : null,
  );
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    document.title = 'Work | Santiago Taxes CRM';
  }, []);

  const listProps =
    view === 'all'
      ? { assignedTo: member ?? undefined }
      : { scope: view as TaskScope };
  const memberName = (() => {
    const m = staffData?.data?.find((x) => String(x.id) === member);
    return m ? `${m.firstName} ${m.lastName}` : 'this person';
  })();

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <h1 className='mr-3 text-2xl font-semibold tracking-tight'>Work</h1>
          <Segmented
            label='Whose work'
            value={view}
            onChange={(v) => {
              setView(v);
              if (v !== 'all') setMember(null);
            }}
            options={VIEWS}
          />
          <Select
            value={member ?? ''}
            onValueChange={(v) => {
              setMember(v);
              setView('all');
            }}
          >
            <SelectTrigger
              className={cn(
                'h-9 w-48 bg-white',
                member && 'border-purple text-purple',
              )}
              aria-label='Show one team member’s work'
            >
              <SelectValue placeholder='Team member…' />
            </SelectTrigger>
            <SelectContent>
              {(staffData?.data ?? []).map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.firstName} {s.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className='flex items-center gap-3'>
          <button
            type='button'
            className='cursor-pointer text-sm text-purple hover:underline'
            onClick={() => openWhatsNew(0)}
          >
            What&apos;s new
          </button>
          <Button
            className='cursor-pointer'
            onClick={() => setCreateOpen(true)}
          >
            <PlusIcon /> New work item
          </Button>
        </div>
      </div>

      <div className='flex flex-col gap-3'>
        {member && (
          <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3'>
            <p className='flex items-center gap-2.5 text-sm text-neutral-800'>
              <UsersIcon className='size-4 text-brand' />
              <span>
                Showing work assigned to{' '}
                <strong className='font-semibold'>{memberName}</strong>
              </span>
            </p>
            <Button
              variant='outline'
              size='sm'
              className='cursor-pointer bg-white'
              onClick={() => setMember(null)}
            >
              <XIcon /> Show everyone
            </Button>
          </div>
        )}
        <TasksList
          // Remount when the view changes so filters reset.
          key={JSON.stringify({ view, member })}
          {...listProps}
          showParty
        />
      </div>

      <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
