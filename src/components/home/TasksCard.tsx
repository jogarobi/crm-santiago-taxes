'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format, isThisYear } from 'date-fns';
import { BriefcaseIcon, CheckCircle2Icon } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusBadge } from '@/components/StatusBadge';
import { ServiceBadge } from '@/components/ServiceBadge';
import { Button } from '@/components/ui/button';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { useStaff } from '@/hooks/use-staff';
import { useTasks, useUpdateTask } from '@/hooks/use-tasks';
import { taskGroup } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { Card } from '@/components/home/ui';

const ME = 'me';
const SHOW = 6;

/** Compact "my tasks by due date". Can switch to a staff member's tasks. */
export function TasksCard({ onCreate }: { onCreate: () => void }) {
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [who, setWho] = useState(ME);
  const [openId, setOpenId] = useState<number | null>(null);
  const update = useUpdateTask();
  const { data, isLoading, isError, refetch } = useTasks({
    status: 'open',
    topLevel: true,
    limit: SHOW,
    ...(who === ME
      ? { scope: 'mine' as const }
      : { assignedTo: who === 'everyone' ? undefined : who }),
  });

  const tasks = data?.tasks ?? [];
  const workHref =
    who === ME ? '/tasks?view=assigned' : `/tasks?staff=${who}`;

  return (
    <Card className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='font-semibold text-neutral-900'>Work</h2>
        <div className='flex items-center gap-2'>
          <Select value={who} onValueChange={setWho}>
            <SelectTrigger size='sm' className='w-36' aria-label='Whose work'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ME}>Mine</SelectItem>
              <SelectItem value='everyone'>Everyone</SelectItem>
              {(staffData?.data ?? []).map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.firstName} {s.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Link href={workHref} className='text-sm text-purple hover:underline'>
            View work
          </Link>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className='h-16 w-full' />
      ) : isError ? (
        <div role='alert' className='flex items-center gap-2 text-sm'>
          Couldn&apos;t load work.
          <Button size='sm' variant='outline' onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : tasks.length === 0 ? (
        <div className='flex items-center gap-2 py-2 text-sm text-neutral-600'>
          <CheckCircle2Icon className='size-5 text-emerald-500' />
          No open work.
          <button
            type='button'
            onClick={onCreate}
            className='cursor-pointer text-purple hover:underline'
          >
            New work item
          </button>
        </div>
      ) : (
        <ul className='divide-y'>
          {tasks.map((t) => {
            const late = taskGroup(t) === 'overdue';
            return (
              <li key={t.id} className='flex items-start gap-3 py-3'>
                {t.stageId ? (
                  <BriefcaseIcon
                    className='mt-1 size-4 shrink-0 text-brand'
                    aria-hidden='true'
                  />
                ) : (
                  <Checkbox
                    className='mt-1'
                    aria-label={`Mark "${t.title}" as done`}
                    disabled={update.isPending}
                    onCheckedChange={() =>
                      update.mutate({ taskId: t.id, data: { status: 'done' } })
                    }
                  />
                )}
                <button
                  type='button'
                  onClick={() => setOpenId(t.id)}
                  className='min-w-0 flex-1 cursor-pointer rounded-sm text-left hover:text-brand focus-visible:outline-ring'
                >
                  <span className='line-clamp-2 text-base leading-snug font-medium'>
                    {t.title}
                  </span>
                  <span className='mt-1.5 flex flex-wrap items-center gap-1.5'>
                    {t.serviceName && <ServiceBadge name={t.serviceName} />}
                    {t.stageId ? (
                      <StatusBadge
                        kind='case'
                        stage={t.stageName ?? null}
                        closed={false}
                      />
                    ) : (
                      <StatusBadge
                        kind='task'
                        status={t.waitingOn ? 'waiting' : t.status}
                      />
                    )}
                    {t.dueAt && (
                      <span
                        className={cn(
                          'text-sm',
                          late
                            ? 'font-medium text-red-700'
                            : 'text-neutral-600',
                        )}
                      >
                        Due{' '}
                        {format(
                          new Date(t.dueAt),
                          isThisYear(new Date(t.dueAt))
                            ? 'MMM d'
                            : 'MMM d, yyyy',
                        )}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {data?.hasMore && (
        <Link
          href={workHref}
          className='self-start text-sm text-brand hover:underline'
        >
          View {data.total - tasks.length} more
        </Link>
      )}
      <TaskSheet taskId={openId} onOpenChange={(o) => !o && setOpenId(null)} />
    </Card>
  );
}
