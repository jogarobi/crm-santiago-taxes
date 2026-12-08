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

// View of the whole team, or of one staff member.
const EVERYONE = 'everyone';

const SCOPES: { value: TaskScope | typeof EVERYONE; label: string }[] = [
  { value: 'mine', label: 'Mine' },
  { value: 'assigned', label: 'Assigned to me' },
  { value: 'created', label: 'Created by me' },
  { value: EVERYONE, label: 'All' },
];

export default function TasksPage() {
  return (
    <Suspense fallback={<h1 className='text-2xl font-semibold'>Work</h1>}>
      <WorkPage />
    </Suspense>
  );
}

function WorkPage() {
  const staffParam = useSearchParams().get('staff');
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [scope, setScope] = useState<TaskScope>('mine');
  const [teamView, setTeamView] = useState<string | null>(
    staffParam === EVERYONE || (staffParam && /^[1-9][0-9]*$/.test(staffParam))
      ? staffParam
      : null,
  );
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    document.title = 'Work | Santiago Taxes CRM';
  }, []);

  // Team view: no scope, optionally one staff member's tasks.
  const listProps = teamView
    ? { assignedTo: teamView === EVERYONE ? undefined : teamView }
    : { scope };

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <h1 className='mr-3 text-2xl font-semibold tracking-tight'>Work</h1>
          <Segmented
            label='Whose tasks'
            value={
              teamView === EVERYONE ? EVERYONE : teamView ? null : scope
            }
            onChange={(v) => {
              if (v === EVERYONE) {
                setTeamView(EVERYONE);
                return;
              }
              setScope(v);
              setTeamView(null);
            }}
            options={SCOPES}
          />
          <Select
            value={teamView && teamView !== EVERYONE ? teamView : ''}
            onValueChange={(v) => setTeamView(v)}
          >
            <SelectTrigger
              className={cn(
                'h-9 w-48 bg-white',
                teamView &&
                  teamView !== EVERYONE &&
                  'border-purple text-purple',
              )}
              aria-label='View a team member’s tasks'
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
        {teamView && (
          <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3'>
            <p className='flex items-center gap-2.5 text-sm text-neutral-800'>
              <UsersIcon className='size-4 text-brand' />
              {teamView === EVERYONE ? (
                <span>
                  Showing <strong className='font-semibold'>everyone’s</strong>{' '}
                  work
                </span>
              ) : (
                <span>
                  Showing work assigned to{' '}
                  <strong className='font-semibold'>
                    {(() => {
                      const m = staffData?.data?.find(
                        (x) => String(x.id) === teamView,
                      );
                      return m ? `${m.firstName} ${m.lastName}` : 'this person';
                    })()}
                  </strong>
                </span>
              )}
            </p>
            <Button
              variant='outline'
              size='sm'
              className='cursor-pointer bg-white'
              onClick={() => setTeamView(null)}
            >
              <XIcon /> Back to my work
            </Button>
          </div>
        )}
        <TasksList
          // Remount when the view changes so filters reset.
          key={JSON.stringify({ scope, teamView })}
          {...listProps}
          showParty
        />
      </div>

      <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
