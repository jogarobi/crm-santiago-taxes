'use client';

import { useEffect, useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TasksList } from '@/components/TasksList';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useStaff } from '@/hooks/use-staff';
import { cn } from '@/lib/utils';
import type { TaskScope } from '@/lib/types/task';

const SCOPES: { value: TaskScope; label: string }[] = [
  { value: 'mine', label: 'All my tasks' },
  { value: 'assigned', label: 'Assigned to me' },
  { value: 'created', label: 'Created by me' },
];

// Owner-only view of the whole team, or of one staff member.
const EVERYONE = 'everyone';

export default function TasksPage() {
  const { data: me } = useCurrentUser();
  const isOwner = me?.role === 'owner';
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [scope, setScope] = useState<TaskScope>('mine');
  const [teamView, setTeamView] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    document.title = 'Tasks | Santiago Taxes CRM';
  }, []);

  // Team view (owners): no scope, optionally one staff member's tasks.
  const listProps = teamView
    ? { assignedTo: teamView === EVERYONE ? undefined : teamView }
    : { scope };

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <h1 className='mr-3 text-2xl font-semibold'>Tasks</h1>
          {SCOPES.map((s) => (
            <button
              key={s.value}
              type='button'
              onClick={() => {
                setScope(s.value);
                setTeamView(null);
              }}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
                !teamView && scope === s.value
                  ? 'border-purple bg-purple text-white'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900',
              )}
            >
              {s.label}
            </button>
          ))}
          {isOwner && (
            <Select
              value={teamView ?? ''}
              onValueChange={(v) => setTeamView(v)}
            >
              <SelectTrigger
                className={cn(
                  'h-9 w-48',
                  teamView && 'border-purple text-purple',
                )}
              >
                <SelectValue placeholder='Team view…' />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={EVERYONE}>Everyone</SelectItem>
                {(staffData?.data ?? []).map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.firstName} {s.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <Button
          className='cursor-pointer bg-purple'
          onClick={() => setCreateOpen(true)}
        >
          <PlusIcon /> New Task
        </Button>
      </div>

      <div className='rounded-xl border bg-white p-6'>
        <TasksList
          // Remount when the view changes so search and "done" reset.
          key={JSON.stringify({ scope, teamView })}
          {...listProps}
          showParty
        />
      </div>

      <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
