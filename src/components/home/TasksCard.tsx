'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format, isThisYear } from 'date-fns';
import { CheckCircle2Icon } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useStaff } from '@/hooks/use-staff';
import { useTasks, useUpdateTask } from '@/hooks/use-tasks';
import { taskGroup } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { Card, Pill } from '@/components/home/ui';

const ME = 'me';
const SHOW = 6;

/** Compact "my tasks by due date". Owners can look at a staff member's tasks. */
export function TasksCard({ onCreate }: { onCreate: () => void }) {
  const { data: me } = useCurrentUser();
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [who, setWho] = useState(ME);
  const [openId, setOpenId] = useState<number | null>(null);
  const update = useUpdateTask();
  const { data, isLoading } = useTasks({
    status: 'open',
    limit: 200,
    ...(who === ME ? { scope: 'mine' as const } : { assignedTo: who }),
  });

  const tasks = (data?.tasks ?? []).filter((t) => !t.waitingOn);
  const overdue = tasks.filter((t) => taskGroup(t) === 'overdue').length;
  const today = tasks.filter((t) => taskGroup(t) === 'today').length;

  return (
    <Card className='flex flex-col gap-3'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='font-semibold text-neutral-900'>Tasks</h2>
        <div className='flex items-center gap-2'>
          {me?.role === 'owner' && (
            <Select value={who} onValueChange={setWho}>
              <SelectTrigger size='sm' className='w-36 text-xs'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ME}>Mine</SelectItem>
                {(staffData?.data ?? []).map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.firstName} {s.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Link href='/tasks' className='text-sm text-purple hover:underline'>
            All
          </Link>
        </div>
      </div>

      {!isLoading && (overdue > 0 || today > 0) && (
        <div className='flex gap-2'>
          {overdue > 0 && <Pill tone='red'>{overdue} overdue</Pill>}
          {today > 0 && <Pill tone='amber'>{today} due today</Pill>}
        </div>
      )}

      {isLoading ? (
        <Skeleton className='h-16 w-full' />
      ) : tasks.length === 0 ? (
        <div className='flex items-center gap-2 py-2 text-sm text-neutral-600'>
          <CheckCircle2Icon className='size-5 text-emerald-500' />
          All caught up.
          <button
            type='button'
            onClick={onCreate}
            className='cursor-pointer text-purple hover:underline'
          >
            Create task
          </button>
        </div>
      ) : (
        <ul className='flex flex-col'>
          {tasks.slice(0, SHOW).map((t) => {
            const late = taskGroup(t) === 'overdue';
            return (
              <li key={t.id} className='flex items-center gap-3 py-1.5'>
                <Checkbox
                  aria-label='Mark as done'
                  onCheckedChange={() =>
                    update.mutate({ taskId: t.id, data: { status: 'done' } })
                  }
                />
                <button
                  type='button'
                  onClick={() => setOpenId(t.id)}
                  className='min-w-0 flex-1 cursor-pointer truncate text-left text-sm text-neutral-800 hover:text-purple'
                >
                  {t.title}
                </button>
                {t.dueAt && (
                  <span
                    className={cn(
                      'shrink-0 text-xs',
                      late ? 'font-medium text-rose-600' : 'text-neutral-500',
                    )}
                  >
                    {format(
                      new Date(t.dueAt),
                      isThisYear(new Date(t.dueAt)) ? 'MMM d' : 'MMM d, yyyy',
                    )}
                  </span>
                )}
              </li>
            );
          })}
          {tasks.length > SHOW && (
            <Link
              href='/tasks'
              className='pt-1 text-xs text-neutral-500 hover:underline'
            >
              +{tasks.length - SHOW} more
            </Link>
          )}
        </ul>
      )}
      <TaskSheet taskId={openId} onOpenChange={(o) => !o && setOpenId(null)} />
    </Card>
  );
}
