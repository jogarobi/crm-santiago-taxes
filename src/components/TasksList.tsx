'use client';

import { useMemo, useState } from 'react';
import { format, isThisYear } from 'date-fns';
import {
  BriefcaseIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  Loader2,
  RepeatIcon,
  SearchIcon,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { useTasks, useUpdateTask } from '@/hooks/use-tasks';
import { groupTasks, taskGroup } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import type { Task, TaskScope } from '@/lib/types/task';

interface TasksListProps {
  accountId?: number;
  businessId?: number;
  caseId?: number;
  scope?: TaskScope;
  /** Owners: show one staff member's tasks. */
  assignedTo?: string;
  /** Show the client / business / case chip on each row. */
  showParty?: boolean;
}

function initials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

function dueLabel(iso: string): string {
  const d = new Date(iso);
  return format(d, isThisYear(d) ? 'MMM d' : 'MMM d, yyyy');
}

function TaskRow({
  task,
  showParty,
  onOpen,
}: {
  task: Task;
  showParty: boolean;
  onOpen: () => void;
}) {
  const update = useUpdateTask();
  const done = task.status === 'done';
  const overdue = !done && taskGroup(task) === 'overdue';
  const party = task.businessName ?? task.accountName;

  return (
    <li className='group flex items-center gap-3 border-b px-2 py-2.5 last:border-b-0 hover:bg-neutral-50'>
      <Checkbox
        checked={done}
        disabled={update.isPending}
        aria-label={done ? 'Mark as not done' : 'Mark as done'}
        onCheckedChange={(v) =>
          update.mutate({
            taskId: task.id,
            data: { status: v ? 'done' : 'todo' },
          })
        }
      />
      <button
        type='button'
        onClick={onOpen}
        className='flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left'
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[15px]',
            done && 'text-neutral-400 line-through',
          )}
        >
          {task.title}
          {task.recurrence && (
            <RepeatIcon size={12} className='ml-1.5 inline text-neutral-400' />
          )}
        </span>
        {task.waitingOn && !done && (
          <span className='hidden max-w-48 truncate rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800 md:inline'>
            Waiting: {task.waitingOn}
          </span>
        )}
        {showParty && task.caseServiceName && (
          <span className='hidden items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700 lg:flex'>
            <BriefcaseIcon size={11} /> {task.caseServiceName}
          </span>
        )}
        {showParty && party && (
          <span className='hidden max-w-40 truncate rounded-full border px-2 py-0.5 text-xs text-purple md:inline'>
            {party}
          </span>
        )}
        <span
          title={task.assigneeName ?? undefined}
          className='flex size-6 shrink-0 items-center justify-center rounded-full bg-purple/10 text-[10px] font-semibold text-purple'
        >
          {initials(task.assigneeName)}
        </span>
        <span
          className={cn(
            'w-20 shrink-0 text-right text-xs',
            overdue ? 'font-medium text-red-700' : 'text-neutral-500',
          )}
        >
          {task.dueAt ? dueLabel(task.dueAt) : '—'}
        </span>
      </button>
    </li>
  );
}

/**
 * Compact task list grouped into Overdue, Today, This week, Later, No due
 * date and Waiting on others, with a collapsible Done section. Clicking a
 * task opens it in a side sheet.
 */
export function TasksList({
  accountId,
  businessId,
  caseId,
  scope,
  assignedTo,
  showParty = !accountId && !businessId && !caseId,
}: TasksListProps) {
  const [search, setSearch] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);

  const base = {
    accountId,
    businessId,
    caseId,
    scope,
    assignedTo,
    search: search || undefined,
  };
  const { data: open, isLoading } = useTasks({
    ...base,
    status: 'open',
    limit: 500,
  });
  const { data: done, isLoading: doneLoading } = useTasks({
    ...base,
    status: 'done',
    limit: 25,
  });

  const groups = useMemo(() => groupTasks(open?.tasks ?? []), [open]);
  const doneTasks = useMemo(
    () =>
      (done?.tasks ?? [])
        .slice()
        .sort((a, b) =>
          (b.completedAt ?? '').localeCompare(a.completedAt ?? ''),
        ),
    [done],
  );

  return (
    <div className='flex flex-col gap-4'>
      <div className='relative'>
        <SearchIcon
          size={16}
          className='absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400'
        />
        <input
          type='text'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search tasks...'
          className='w-full rounded-lg border py-2 pr-3 pl-9 text-sm'
        />
      </div>

      {isLoading ? (
        <div className='flex items-center gap-2 py-8 text-sm text-neutral-500'>
          <Loader2 className='size-4 animate-spin text-purple' /> Loading
          tasks...
        </div>
      ) : groups.length === 0 ? (
        <p className='py-8 text-center text-sm text-neutral-500'>
          {search ? `No open tasks match "${search}".` : 'No open tasks.'}
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.key}>
            <h4
              className={cn(
                'mb-1 px-2 text-xs font-semibold tracking-wide uppercase',
                g.key === 'overdue' ? 'text-red-700' : 'text-neutral-500',
              )}
            >
              {g.label} <span className='font-normal'>({g.tasks.length})</span>
            </h4>
            <ul className='rounded-lg border bg-white'>
              {g.tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  showParty={showParty}
                  onOpen={() => setOpenTaskId(t.id)}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      <section>
        <button
          type='button'
          onClick={() => setShowDone((v) => !v)}
          className='flex cursor-pointer items-center gap-1 px-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase'
        >
          {showDone ? (
            <ChevronDownIcon size={14} />
          ) : (
            <ChevronRightIcon size={14} />
          )}
          Recently done {done ? `(${done.total})` : ''}
        </button>
        {showDone &&
          (doneLoading ? (
            <Loader2 className='m-2 size-4 animate-spin text-purple' />
          ) : doneTasks.length === 0 ? (
            <p className='px-2 py-3 text-sm text-neutral-500'>
              Nothing done yet.
            </p>
          ) : (
            <ul className='mt-1 rounded-lg border bg-white'>
              {doneTasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  showParty={showParty}
                  onOpen={() => setOpenTaskId(t.id)}
                />
              ))}
            </ul>
          ))}
      </section>

      <TaskSheet
        taskId={openTaskId}
        onOpenChange={(o) => !o && setOpenTaskId(null)}
      />
    </div>
  );
}
