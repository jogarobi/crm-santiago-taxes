'use client';

import { useDeferredValue, useId, useState, type ReactNode } from 'react';
import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isThisYear,
  startOfDay,
} from 'date-fns';
import {
  ClipboardListIcon,
  BriefcaseIcon,
  RepeatIcon,
  Building2Icon,
  UserIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useServices } from '@/hooks/use-services';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StageProgress } from '@/components/tasks/StageProgress';
import {
  PartyFilter,
  type PickedParty,
} from '@/components/tasks/PartyFilter';
import { MoveStageDialog } from '@/components/tasks/MoveStageDialog';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { ServiceBadge } from '@/components/ServiceBadge';
import { StatusBadge, TaskStatusIcon } from '@/components/StatusBadge';
import { useServiceStages } from '@/hooks/use-service-stages';
import {
  useTasks,
  useUpdateTask,
  type FetchTasksParams,
} from '@/hooks/use-tasks';
import { groupTasks, taskGroup } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { toTitleCase } from '@/lib/utils/string';
import type { Task, TaskScope } from '@/lib/types/task';
import type { ServiceStage } from '@/lib/types/service-stage';

interface TasksListProps {
  accountId?: number;
  businessId?: number;
  scope?: TaskScope;
  /** Owners: show one staff member's tasks. */
  assignedTo?: string;
  /** Show the client / business chip on each row. */
  showParty?: boolean;
  action?: ReactNode;
}

function initials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'done', label: 'Done' },
  { value: 'delayed', label: 'Delayed' },
  { value: 'abandoned', label: 'Abandoned' },
  { value: 'all', label: 'All statuses' },
] as const;

const DATE_OPTIONS = [
  { value: 'any', label: 'Any date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'week', label: 'Due this week' },
  { value: 'month', label: 'Due this month' },
  { value: 'none', label: 'No due date' },
  { value: 'dueAt', label: 'Due date range' },
  { value: 'completedAt', label: 'Completion date range' },
  { value: 'createdAt', label: 'Created date range' },
] as const;

type StatusFilter = (typeof STATUS_OPTIONS)[number]['value'];
type DateFilter = (typeof DATE_OPTIONS)[number]['value'];
type PartyFilter = NonNullable<FetchTasksParams['party']> | 'any';

function isDateRange(date: DateFilter) {
  return date === 'dueAt' || date === 'completedAt' || date === 'createdAt';
}

function dateParams(
  date: DateFilter,
  from: string,
  to: string,
): FetchTasksParams {
  if (date === 'any') return {};
  const now = new Date();
  const today = startOfDay(now).toISOString();
  switch (date) {
    case 'none':
      return { dateField: 'dueAt', undated: true };
    case 'overdue':
      return {
        dateField: 'dueAt',
        dateTo: new Date(Date.parse(today) - 1).toISOString(),
      };
    case 'today':
    case 'week':
    case 'month': {
      const end =
        date === 'today'
          ? endOfDay(now)
          : date === 'week'
            ? endOfWeek(now, { weekStartsOn: 1 })
            : endOfMonth(now);
      return { dateField: 'dueAt', dateFrom: today, dateTo: end.toISOString() };
    }
    default:
      return {
        dateField: date,
        dateFrom: from
          ? startOfDay(new Date(from + 'T00:00:00')).toISOString()
          : undefined,
        dateTo: to
          ? endOfDay(new Date(to + 'T00:00:00')).toISOString()
          : undefined,
      };
  }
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
  const [moveTo, setMoveTo] = useState<ServiceStage | null>(null);
  const done = task.status === 'done';

  if (task.stageId) {
    return (
      <div className='flex w-full min-w-0 max-w-72 flex-col gap-1.5'>
        <Select
          value={task.stageId ? String(task.stageId) : ''}
          onValueChange={(v) => {
            const stage = stages.find((s) => String(s.id) === v);
            if (stage) setMoveTo(stage);
          }}
        >
          <SelectTrigger
            size='sm'
            className='h-auto w-fit max-w-full min-w-0 border-0 bg-transparent p-0 shadow-none [&>span]:min-w-0'
            aria-label={`Stage of "${task.title}"`}
            aria-description={task.stageName ?? undefined}
            title={done ? 'Done' : (task.stageName ?? 'Open')}
          >
            <StatusBadge
              kind='case'
              stage={task.stageName ?? null}
              closed={done}
            />
          </SelectTrigger>
          <SelectContent
            align='start'
            className='max-w-[min(24rem,calc(100vw-2rem))]'
          >
            {stages.map((s) => (
              <SelectItem
                key={s.id}
                value={String(s.id)}
                className='h-auto min-h-9 whitespace-normal [overflow-wrap:anywhere]'
              >
                <TaskStatusIcon
                  status={s.isTerminal ? 'done' : 'stage'}
                  stage={s.name}
                />
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <StageProgress stages={stages} currentStageId={task.stageId} />
        <MoveStageDialog
          stage={moveTo}
          from={task.stageName}
          pending={update.isPending}
          onCancel={() => setMoveTo(null)}
          onMove={(stage, comment) => {
            setMoveTo(null);
            update.mutate({
              taskId: task.id,
              data: { stageId: stage.id, comment: comment || undefined },
            });
          }}
        />
      </div>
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
        className='h-auto w-fit max-w-full min-w-0 border-0 bg-transparent p-0 shadow-none [&>span]:min-w-0'
        aria-label={`Status of "${task.title}"`}
      >
        <StatusBadge kind='task' status={current} />
      </SelectTrigger>
      <SelectContent>
        {GENERAL_STATUSES.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            <TaskStatusIcon status={s.value} />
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
  showCompletedDate,
  onOpen,
}: {
  task: Task;
  showParty: boolean;
  showCompletedDate: boolean;
  onOpen: () => void;
}) {
  const update = useUpdateTask();
  const done = task.status === 'done';
  const overdue = !done && taskGroup(task) === 'overdue';
  const party = task.businessName ?? task.accountName;
  const date = showCompletedDate ? task.completedAt : task.dueAt;
  const serviceName =
    task.serviceName?.trim().toLowerCase() === task.title.trim().toLowerCase()
      ? null
      : task.serviceName;

  return (
    <li className='grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 border-b px-3 py-3 last:border-b-0 hover:bg-neutral-50 sm:grid-cols-[1rem_minmax(0,1fr)_minmax(0,22%)_minmax(0,18%)_5.5rem] sm:items-center sm:px-4'>
      {task.stageId ? (
        <BriefcaseIcon
          className='mt-1 size-4 text-neutral-500 sm:mt-0'
          aria-label='Service work'
        />
      ) : (
        <Checkbox
          className='mt-1 sm:mt-0'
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
      )}
      <button
        type='button'
        onClick={onOpen}
        className='flex min-w-0 cursor-pointer rounded-sm text-left focus-visible:outline-ring'
      >
        <span className='flex min-w-0 flex-1 flex-col gap-1'>
          <span
            className={cn(
              'line-clamp-2 text-base leading-snug font-medium text-neutral-900',
              done && 'text-neutral-700',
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
            serviceName ||
            task.subitems ||
            (task.waitingOn && !done)) && (
            <span className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-600'>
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
              {serviceName && <ServiceBadge name={serviceName} variant='dot' />}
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
      <div className='col-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 sm:col-span-3 sm:col-start-auto sm:grid sm:grid-cols-subgrid'>
        <RowStatus task={task} />
        <span className='flex min-w-0 items-center gap-2'>
          <span
            aria-hidden='true'
            className='flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand'
          >
            {initials(task.assigneeName)}
          </span>
          <span className='truncate text-sm text-neutral-700'>
            {task.assigneeName ?? 'Unassigned'}
          </span>
        </span>
        <span
          className={cn(
            'text-sm tabular-nums sm:text-right',
            overdue ? 'font-medium text-red-700' : 'text-neutral-600',
          )}
        >
          {date && (
            <>
              <span className='sr-only'>
                {showCompletedDate ? 'Completed ' : 'Due '}
              </span>
              {dueLabel(date)}
            </>
          )}
        </span>
      </div>
    </li>
  );
}

const PAGE_SIZE = 50;

function WorkResults({
  params,
  showParty,
  onOpen,
  empty,
}: {
  params: FetchTasksParams;
  showParty: boolean;
  onOpen: (id: number) => void;
  /** Empty-state copy for the current filters. */
  empty: { title: string; hint: string };
}) {
  const [page, setPage] = useState(0);
  const { data, isPending, isError, refetch } = useTasks({
    ...params,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });
  const rows = data?.tasks ?? [];
  const doneView = params.status === 'done';
  const groups = groupTasks(rows.filter((task) => task.status !== 'done'));
  const completed = rows.filter((task) => task.status === 'done');
  const total = data?.total ?? 0;

  if (isPending) {
    return (
      <div aria-label='Loading work' role='status' className='space-y-2 p-4'>
        <Skeleton className='h-12 w-full' />
        <Skeleton className='h-12 w-full' />
        <Skeleton className='h-12 w-full' />
      </div>
    );
  }
  if (isError) {
    return (
      <div role='alert' className='flex items-center gap-2 p-4 text-sm'>
        Couldn&apos;t load work.
        <Button variant='outline' size='sm' onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      {rows.length === 0 ? (
        <div className='flex flex-col items-center gap-2 px-4 py-10 text-center'>
          <ClipboardListIcon
            className='size-6 text-neutral-500'
            aria-hidden='true'
          />
          <p className='font-medium'>
            {page > 0 ? 'No items on this page' : empty.title}
          </p>
          <p className='text-sm text-neutral-600'>
            {page > 0 ? 'Go back to see the remaining items.' : empty.hint}
          </p>
        </div>
      ) : (
        <>
          <p role='status' className='sr-only'>
            {total} {total === 1 ? 'item' : 'items'}
          </p>
          {[
            ...groups,
            ...(completed.length
              ? [{ key: 'done', label: 'Done', tasks: completed }]
              : []),
          ].map((group) => (
            <section key={group.key} className='border-b last:border-b-0'>
              <h3
                className={cn(
                  'border-b bg-neutral-50 px-3 py-2 text-sm font-medium sm:px-4',
                  group.key === 'overdue' && 'text-red-700',
                )}
              >
                {group.label}
              </h3>
              <ul>
                {group.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    showParty={showParty}
                    showCompletedDate={doneView}
                    onOpen={() => onOpen(task.id)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      {(page > 0 || data?.hasMore) && (
        <div className='flex flex-wrap items-center justify-between gap-2 border-t p-3 text-sm text-neutral-600'>
          <span>
            {rows.length
              ? `${page * PAGE_SIZE + 1}–${page * PAGE_SIZE + rows.length} of ${total}`
              : `Page ${page + 1}`}
          </span>
          <div className='flex gap-2'>
            <Button
              variant='outline'
              size='sm'
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant='outline'
              size='sm'
              disabled={!data?.hasMore}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

export function TasksList({
  accountId,
  businessId,
  scope,
  assignedTo,
  showParty = !accountId && !businessId,
  action,
}: TasksListProps) {
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search.trim());
  const [status, setStatus] = useState<StatusFilter>('open');
  const [date, setDate] = useState<DateFilter>('any');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [service, setService] = useState('any');
  const [party, setParty] = useState<PartyFilter>('any');
  const [picked, setPicked] = useState<PickedParty | null>(null);
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);
  const { data: services } = useServices({ limit: 1000 });
  const [stage, setStage] = useState('any');
  const { data: stages = [] } = useServiceStages(
    service === 'any' ? null : Number(service),
  );
  const rangeId = useId();
  const invalidRange = isDateRange(date) && from && to && from > to;
  const filtered =
    search ||
    status !== 'open' ||
    date !== 'any' ||
    service !== 'any' ||
    party !== 'any' ||
    picked !== null;

  // Only the status filter is set: say what's missing in plain words.
  const onlyStatus =
    !search &&
    date === 'any' &&
    service === 'any' &&
    party === 'any' &&
    picked === null;
  const statusLabel =
    STATUS_OPTIONS.find((o) => o.value === status)?.label ?? '';
  const emptyCopy = !onlyStatus
    ? {
        title: 'No matching work',
        hint: 'Try another status, date range, or search.',
      }
    : status === 'open'
      ? {
          title: 'No open work items',
          hint: 'Everything here is done. New work items show up here.',
        }
      : status === 'all'
        ? { title: 'No work items yet', hint: 'New work items show up here.' }
        : {
            title: `No ${statusLabel.toLowerCase()} work items`,
            hint: 'Try another status.',
          };

  const params: FetchTasksParams = {
    accountId: picked?.kind === 'client' ? picked.id : accountId,
    businessId: picked?.kind === 'business' ? picked.id : businessId,
    scope,
    assignedTo,
    topLevel: true,
    search: term || undefined,
    status:
      status === 'all' ? undefined : status === 'waiting' ? 'open' : status,
    waiting:
      status === 'waiting'
        ? true
        : status === 'todo' ||
            status === 'in_progress' ||
            status === 'delayed' ||
            status === 'abandoned'
          ? false
          : undefined,
    sort: status === 'done' ? 'completed' : undefined,
    serviceId: service === 'any' ? undefined : Number(service),
    stageId: stage === 'any' ? undefined : Number(stage),
    party: party === 'any' || picked ? undefined : party,
    ...dateParams(date, from, to),
  };

  return (
    <div className='overflow-hidden rounded-xl border bg-background'>
      <div className='space-y-3 border-b bg-neutral-50/60 p-3 sm:p-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <div className='relative w-full sm:w-auto sm:min-w-52 sm:flex-1'>
            <SearchIcon
              size={16}
              className='pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-500'
            />
            <Input
              type='search'
              aria-label='Search work'
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder='Search work'
              className='h-9 bg-background pl-9'
            />
          </div>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as StatusFilter);
              if (date === 'completedAt' && v !== 'done' && v !== 'all')
                setDate('any');
            }}
          >
            <SelectTrigger aria-label='Status' className='h-9 bg-background'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <TaskStatusIcon status={option.value} />
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={date}
            onValueChange={(v) => {
              setDate(v as DateFilter);
              setFrom('');
              setTo('');
              if (v === 'completedAt') setStatus('done');
            }}
          >
            <SelectTrigger
              aria-label='Date filter'
              className='h-9 bg-background'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={service}
            onValueChange={(value) => {
              setService(value);
              setStage('any');
            }}
          >
            <SelectTrigger
              aria-label='Service'
              className='h-9 max-w-full bg-background'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='any'>Any service</SelectItem>
              {services?.services.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {stages.length > 0 && (
            <Select value={stage} onValueChange={setStage}>
              <SelectTrigger
                aria-label='Stage'
                className='h-9 max-w-full bg-background'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='any'>
                  <TaskStatusIcon status='all' />
                  Any stage
                </SelectItem>
                {stages.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    <TaskStatusIcon
                      status={item.isTerminal ? 'done' : 'stage'}
                      stage={item.name}
                    />
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {showParty && <PartyFilter value={picked} onChange={setPicked} />}
          {showParty && !picked && (
            <Select
              value={party}
              onValueChange={(v) => setParty(v as PartyFilter)}
            >
              <SelectTrigger
                aria-label='Linked to'
                className='h-9 bg-background'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='any'>Any client or business</SelectItem>
                <SelectItem value='people'>Clients only</SelectItem>
                <SelectItem value='businesses'>Businesses only</SelectItem>
              </SelectContent>
            </Select>
          )}
          {filtered && (
            <Button
              variant='ghost'
              size='sm'
              onClick={() => {
                setSearch('');
                setStatus('open');
                setDate('any');
                setFrom('');
                setTo('');
                setService('any');
                setStage('any');
                setParty('any');
                setPicked(null);
              }}
            >
              <XIcon /> Clear filters
            </Button>
          )}
          {action}
        </div>

        {isDateRange(date) && (
          <div className='flex flex-wrap items-end gap-3'>
            <div className='space-y-1.5'>
              <Label htmlFor={`${rangeId}-from`}>From</Label>
              <Input
                id={`${rangeId}-from`}
                type='date'
                value={from}
                aria-invalid={!!invalidRange}
                onChange={(e) => setFrom(e.target.value)}
                className='bg-background'
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor={`${rangeId}-to`}>To</Label>
              <Input
                id={`${rangeId}-to`}
                type='date'
                value={to}
                aria-invalid={!!invalidRange}
                onChange={(e) => setTo(e.target.value)}
                className='bg-background'
              />
            </div>
            {invalidRange && (
              <p role='alert' className='text-sm text-destructive'>
                The end date must be on or after the start date.
              </p>
            )}
          </div>
        )}
      </div>

      {!invalidRange && (
        <WorkResults
          key={JSON.stringify(params)}
          params={params}
          showParty={showParty}
          onOpen={setOpenTaskId}
          empty={emptyCopy}
        />
      )}
      <TaskSheet
        taskId={openTaskId}
        onOpenChange={(open) => !open && setOpenTaskId(null)}
      />
    </div>
  );
}
