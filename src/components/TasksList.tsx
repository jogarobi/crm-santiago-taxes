'use client';

import { useMemo, useState } from 'react';
import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isThisYear,
  startOfDay,
} from 'date-fns';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  Loader2,
  RepeatIcon,
  Building2Icon,
  UserIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { ServiceBadge } from '@/components/ServiceBadge';
import { StatusBadge } from '@/components/StatusBadge';
import { useServiceStages } from '@/hooks/use-service-stages';
import { useTasks, useUpdateTask } from '@/hooks/use-tasks';
import { groupTasks, taskGroup } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { toTitleCase } from '@/lib/utils/string';
import type { Task, TaskScope } from '@/lib/types/task';

interface TasksListProps {
  accountId?: number;
  businessId?: number;
  scope?: TaskScope;
  /** Owners: show one staff member's tasks. */
  assignedTo?: string;
  /** Show the client / business chip on each row. */
  showParty?: boolean;
}

function initials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

type DueFilter =
  | 'any'
  | 'overdue'
  | 'today'
  | 'week'
  | 'month'
  | 'none'
  | 'custom';

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'any', label: 'Any due date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'week', label: 'Due this week' },
  { value: 'month', label: 'Due this month' },
  { value: 'none', label: 'No due date' },
  { value: 'custom', label: 'Custom range' },
];

type PartyFilter = 'any' | 'people' | 'businesses';

const ANY_SERVICE = '__any__';

interface Filters {
  due: DueFilter;
  from?: Date;
  to?: Date;
  service: string;
  party: PartyFilter;
}

const NO_FILTERS: Filters = { due: 'any', service: ANY_SERVICE, party: 'any' };

function matchesDue(task: Task, f: Filters, now: Date): boolean {
  if (f.due === 'any') return true;
  if (f.due === 'none') return !task.dueAt;
  if (!task.dueAt) return false;
  const due = new Date(task.dueAt);
  switch (f.due) {
    case 'overdue':
      return due < startOfDay(now);
    case 'today':
      return due >= startOfDay(now) && due <= endOfDay(now);
    case 'week':
      return (
        due >= startOfDay(now) && due <= endOfWeek(now, { weekStartsOn: 1 })
      );
    case 'month':
      return due >= startOfDay(now) && due <= endOfMonth(now);
    case 'custom':
      return (
        (!f.from || due >= startOfDay(f.from)) &&
        (!f.to || due <= endOfDay(f.to))
      );
  }
}

function matchesFilters(task: Task, f: Filters, now: Date): boolean {
  if (!matchesDue(task, f, now)) return false;
  if (f.service !== ANY_SERVICE && task.serviceName !== f.service) {
    return false;
  }
  if (f.party === 'businesses' && !task.businessName) return false;
  if (f.party === 'people' && (task.businessName || !task.accountName)) {
    return false;
  }
  return true;
}

function dueLabel(iso: string): string {
  const d = new Date(iso);
  return format(d, isThisYear(d) ? 'MMM d' : 'MMM d, yyyy');
}

const GENERAL_STATUSES = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'done', label: 'Done' },
] as const;

/**
 * The item's status as a badge you can click to change: To do / In progress
 * / Waiting / Done for general items, the service's stages for service items.
 */
function RowStatus({ task }: { task: Task }) {
  const update = useUpdateTask();
  const { data: stages = [] } = useServiceStages(task.serviceId ?? null);
  const done = task.status === 'done';

  if (task.serviceId) {
    return (
      <Select
        value={task.stageId ? String(task.stageId) : ''}
        onValueChange={(v) => {
          const stage = stages.find((s) => String(s.id) === v);
          if (!stage) return;
          if (
            stage.isTerminal &&
            !confirm(`Move to "${stage.name}"? This finishes the item.`)
          )
            return;
          update.mutate({ taskId: task.id, data: { stageId: stage.id } });
        }}
      >
        <SelectTrigger
          size='sm'
          className='h-auto w-auto border-0 bg-transparent p-0 shadow-none'
          aria-label={`Stage of "${task.title}"`}
        >
          <StatusBadge
            kind='case'
            stage={task.stageName ?? null}
            closed={done}
          />
        </SelectTrigger>
        <SelectContent>
          {stages.map((s) => (
            <SelectItem key={s.id} value={String(s.id)}>
              {s.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  const current = !done && task.waitingOn ? 'waiting' : task.status;
  return (
    <Select
      value={current}
      onValueChange={(v) => {
        if (v === current) return;
        if (v === 'waiting') {
          const who = window.prompt('Waiting on whom?', task.waitingOn ?? '');
          if (!who?.trim()) return;
          update.mutate({
            taskId: task.id,
            data: {
              waitingOn: who.trim(),
              status: done ? 'in_progress' : task.status,
            },
          });
          return;
        }
        update.mutate({
          taskId: task.id,
          data: { status: v as Task['status'], waitingOn: null },
        });
      }}
    >
      <SelectTrigger
        size='sm'
        className='h-auto w-auto border-0 bg-transparent p-0 shadow-none'
        aria-label={`Status of "${task.title}"`}
      >
        <StatusBadge kind='task' status={current} />
      </SelectTrigger>
      <SelectContent>
        {GENERAL_STATUSES.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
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
    <li className='group flex items-start gap-4 border-b border-neutral-100 px-5 py-4 last:border-b-0 hover:bg-neutral-50/80'>
      <Checkbox
        className={cn('mt-0.5', task.serviceId && 'invisible')}
        checked={done}
        disabled={update.isPending || !!task.serviceId}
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
        className='flex min-w-0 flex-1 cursor-pointer items-start gap-4 text-left'
      >
        <span className='flex min-w-0 flex-1 flex-col gap-1'>
          <span
            className={cn(
              'truncate text-[15px] leading-snug text-neutral-900',
              done && 'text-neutral-400 line-through',
            )}
          >
            {task.title}
            {task.recurrence && (
              <RepeatIcon
                size={12}
                className='ml-1.5 inline text-neutral-400'
                aria-label='Repeats'
              />
            )}
          </span>
          {((showParty && party) ||
            task.serviceName ||
            (task.waitingOn && !done)) && (
            <span className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500'>
              {showParty && party && (
                <span className='flex min-w-0 items-center gap-1 text-purple'>
                  {task.businessName ? (
                    <Building2Icon size={12} className='shrink-0' />
                  ) : (
                    <UserIcon size={12} className='shrink-0' />
                  )}
                  <span className='max-w-56 truncate'>
                    {task.businessName ?? toTitleCase(task.accountName)}
                  </span>
                </span>
              )}
              {task.serviceName && <ServiceBadge name={task.serviceName} />}
              {task.subitems && (
                <span>
                  {task.subitems.done}/{task.subitems.total} sub-items
                </span>
              )}
              {task.waitingOn && !done && (
                <span className='max-w-56 truncate text-amber-800'>
                  on {task.waitingOn}
                </span>
              )}
            </span>
          )}
        </span>
      </button>
      <span className='shrink-0 pt-0.5'>
        <RowStatus task={task} />
      </span>
      <button
        type='button'
        onClick={onOpen}
        className='flex shrink-0 cursor-pointer items-start gap-4 text-left'
      >
        <span className='flex w-40 shrink-0 items-center gap-2 max-sm:w-auto'>
          <span
            aria-hidden='true'
            className='flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand'
          >
            {initials(task.assigneeName)}
          </span>
          <span className='truncate text-sm text-neutral-700 max-sm:sr-only'>
            {task.assigneeName ?? 'Unassigned'}
          </span>
        </span>
        <span
          className={cn(
            'w-20 shrink-0 pt-1 text-right text-xs tabular-nums',
            overdue ? 'font-medium text-red-700' : 'text-neutral-500',
          )}
        >
          {task.dueAt ? dueLabel(task.dueAt) : 'No date'}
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
  scope,
  assignedTo,
  showParty = !accountId && !businessId,
}: TasksListProps) {
  const [search, setSearch] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const setFilter = (patch: Partial<Filters>) =>
    setFilters((f) => ({ ...f, ...patch }));
  const filtered =
    filters.due !== 'any' ||
    filters.service !== ANY_SERVICE ||
    filters.party !== 'any';

  const base = {
    accountId,
    businessId,
    scope,
    assignedTo,
    topLevel: true,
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
    sort: 'completed',
    limit: 25,
  });

  // Services that appear on the loaded tasks, for the service filter.
  const services = useMemo(() => {
    const names = new Set<string>();
    for (const t of [...(open?.tasks ?? []), ...(done?.tasks ?? [])]) {
      if (t.serviceName) names.add(t.serviceName);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [open, done]);

  const groups = useMemo(() => {
    const now = new Date();
    return groupTasks(
      (open?.tasks ?? []).filter((t) => matchesFilters(t, filters, now)),
      now,
    );
  }, [open, filters]);
  // Already newest-completed first from the API.
  const doneTasks = useMemo(() => {
    const now = new Date();
    return (done?.tasks ?? []).filter((t) => matchesFilters(t, filters, now));
  }, [done, filters]);

  return (
    <div className='flex flex-col gap-5'>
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
          className='h-9 w-full rounded-md border border-input bg-transparent pr-3 pl-9 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'
        />
      </div>

      <div className='-mt-2 flex flex-wrap items-center gap-2'>
        <Select
          value={filters.due}
          onValueChange={(v) => setFilter({ due: v as DueFilter })}
        >
          <SelectTrigger size='sm' aria-label='Due date'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DUE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filters.due === 'custom' && (
          <div className='flex items-center gap-2 text-sm text-neutral-500'>
            <div className='w-36'>
              <DateInput
                value={filters.from}
                onChange={(d) => setFilter({ from: d })}
                placeholder='From'
              />
            </div>
            <span>to</span>
            <div className='w-36'>
              <DateInput
                value={filters.to}
                onChange={(d) => setFilter({ to: d })}
                placeholder='To'
              />
            </div>
          </div>
        )}
        {services.length > 0 && (
          <Select
            value={filters.service}
            onValueChange={(v) => setFilter({ service: v })}
          >
            <SelectTrigger size='sm' aria-label='Service'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY_SERVICE}>Any service</SelectItem>
              {services.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {showParty && (
          <Select
            value={filters.party}
            onValueChange={(v) => setFilter({ party: v as PartyFilter })}
          >
            <SelectTrigger size='sm' aria-label='Linked to'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='any'>People and businesses</SelectItem>
              <SelectItem value='people'>People only</SelectItem>
              <SelectItem value='businesses'>Businesses only</SelectItem>
            </SelectContent>
          </Select>
        )}
        {filtered && (
          <Button
            variant='ghost'
            size='sm'
            className='cursor-pointer text-neutral-500'
            onClick={() => setFilters(NO_FILTERS)}
          >
            <XIcon /> Clear filters
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className='flex items-center gap-2 py-8 text-sm text-neutral-500'>
          <Loader2 className='size-4 animate-spin text-purple' /> Loading
          tasks...
        </div>
      ) : groups.length === 0 ? (
        <p className='py-8 text-center text-sm text-neutral-500'>
          {search
            ? `No open tasks match "${search}".`
            : filtered
              ? 'No open tasks match these filters.'
              : 'No open tasks.'}
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.key}>
            <h4
              className={cn(
                'mb-2 flex items-center gap-2 px-1 text-sm font-semibold',
                g.key === 'overdue' ? 'text-red-700' : 'text-neutral-900',
              )}
            >
              {g.label}
              <span className='rounded-full bg-neutral-100 px-1.5 text-xs font-medium text-neutral-600 tabular-nums'>
                {g.tasks.length}
              </span>
            </h4>
            <ul className='overflow-hidden rounded-xl border bg-white'>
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
          className='flex cursor-pointer items-center gap-1 px-1 text-sm font-medium text-neutral-500 hover:text-neutral-900'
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
            <ul className='mt-2 overflow-hidden rounded-xl border bg-white'>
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
