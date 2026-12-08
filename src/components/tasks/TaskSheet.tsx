'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { startOfToday } from 'date-fns';
import {
  ArrowUpRightIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarIcon,
  CircleDotIcon,
  HourglassIcon,
  Loader2,
  RepeatIcon,
  TrashIcon,
  UserIcon,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { HistoryTab } from '@/components/HistoryTab';
import { ServiceBadge } from '@/components/ServiceBadge';
import { StatusBadge, TaskStatusIcon } from '@/components/StatusBadge';
import { Segmented } from '@/components/ui/segmented';
import { useDeleteTask, useTask, useUpdateTask } from '@/hooks/use-tasks';
import { useStaff } from '@/hooks/use-staff';
import { useServiceStages } from '@/hooks/use-service-stages';
import { StageStepper } from '@/components/tasks/StageStepper';
import { MoveStageDialog } from '@/components/tasks/MoveStageDialog';
import {
  LinkToService,
  StatusLog,
  SubItems,
} from '@/components/tasks/WorkItemParts';
import { fmtDate } from '@/lib/dates';
import { recurrenceLabel } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { toTitleCase } from '@/lib/utils/string';
import type { ServiceStage } from '@/lib/types/service-stage';
import type {
  RecurrenceFreq,
  Task,
  TaskStatus,
  UpdateTaskInput,
} from '@/lib/types/task';

const STATUSES = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'done', label: 'Done' },
] as const;
const NO_REPEAT = 'none';

/** Borderless control that reads as a value until hovered or focused. */
const GHOST =
  'h-9 w-full min-w-0 border-transparent bg-transparent px-2 shadow-none hover:bg-neutral-100/80 focus-visible:bg-white data-[state=open]:bg-neutral-100/80';

function toDateInput(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '';
}

type Party = { kind: 'client' | 'business'; href: string; label: string };

function partyLink(t: Task): Party | null {
  if (t.businessId && t.businessName) {
    return {
      kind: 'business',
      href: t.businessAccountId
        ? `/clients/${t.businessAccountId}/businesses/${t.businessId}`
        : '/businesses',
      label: toTitleCase(t.businessName),
    };
  }
  if (t.accountId && t.accountName) {
    return {
      kind: 'client',
      href: `/clients/${t.accountId}`,
      label: toTitleCase(t.accountName),
    };
  }
  return null;
}

/** The client or business this item is for, as a card that opens it. */
function PartyCard({ party }: { party: Party | null }) {
  if (!party) {
    return (
      <div className='flex items-center gap-3 rounded-xl border border-dashed px-3.5 py-3 text-sm text-neutral-500'>
        <UserIcon className='size-4 shrink-0 text-neutral-400' aria-hidden />
        Not linked to a client or business
      </div>
    );
  }
  const Icon = party.kind === 'client' ? UserIcon : Building2Icon;
  return (
    <Link
      href={party.href}
      className='group/party flex items-center gap-3 rounded-xl border bg-white px-3.5 py-3 transition-colors hover:border-brand/40 hover:bg-brand-soft/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
    >
      <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand'>
        <Icon className='size-4' aria-hidden />
      </span>
      <span className='flex min-w-0 flex-1 flex-col'>
        <span className='truncate font-semibold text-neutral-900'>
          {party.label}
        </span>
        <span className='text-xs text-neutral-500'>
          {party.kind === 'client' ? 'Client' : 'Business'} · Open profile
        </span>
      </span>
      <ArrowUpRightIcon
        className='size-4 shrink-0 text-neutral-400 transition-colors group-hover/party:text-brand'
        aria-hidden
      />
    </Link>
  );
}

/** One label + control row in the properties list. */
function Property({
  icon: Icon,
  label,
  htmlFor,
  children,
}: {
  icon: LucideIcon;
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className='grid min-h-10 grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-2'>
      <Label
        htmlFor={htmlFor}
        className='flex items-center gap-2 text-sm font-normal text-neutral-500'
      >
        <Icon className='size-4 shrink-0 text-neutral-400' aria-hidden />
        {label}
      </Label>
      <div className='min-w-0'>{children}</div>
    </div>
  );
}

function SectionHeading({
  children,
  count,
  action,
}: {
  children: ReactNode;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className='flex min-h-8 items-center justify-between gap-2'>
      <h3 className='text-sm font-semibold text-neutral-900'>
        {children}
        {count !== undefined && count > 0 && (
          <span className='ml-1.5 font-normal text-neutral-400 tabular-nums'>
            {count}
          </span>
        )}
      </h3>
      {action}
    </div>
  );
}

function TaskBody({ task, onClose }: { task: Task; onClose: () => void }) {
  const fieldId = useId();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [title, setTitle] = useState(task.title);
  const [details, setDetails] = useState(task.details ?? '');
  const [waitingOn, setWaitingOn] = useState(task.waitingOn ?? '');
  const [pickedWaiting, setPickedWaiting] = useState(false);
  const [activity, setActivity] = useState<'status' | 'all'>('status');
  const [error, setError] = useState<string | null>(null);
  const [moveTo, setMoveTo] = useState<ServiceStage | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const waitingRef = useRef<HTMLInputElement>(null);

  const save = async (data: UpdateTaskInput) => {
    setError(null);
    setNotice(null);
    try {
      const res = await update.mutateAsync({ taskId: task.id, data });
      if (res.next) {
        setNotice(`Next one created, due ${fmtDate(res.next.dueAt)}.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    }
  };

  const party = partyLink(task);
  // A staged service item; an item that only links a service stays general.
  const isService = !!task.stageId;
  const done = task.status === 'done';
  const { data: stages = [] } = useServiceStages(task.serviceId ?? null);
  const status = !done && task.waitingOn ? 'waiting' : task.status;
  const showWaiting = !done && (pickedWaiting || !!task.waitingOn);
  const overdue =
    !done && !!task.dueAt && new Date(task.dueAt) < startOfToday();
  const saveTitle = () => {
    const t = title.trim();
    if (!t) setTitle(task.title);
    else if (t !== task.title) save({ title: t });
  };

  return (
    <div className='flex flex-col'>
      {/* Identity: where it belongs, what it is, where it stands. */}
      <div className='flex flex-col gap-3 px-4 pt-5 pb-6 sm:px-6'>
        <div className='flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1.5 pr-8 text-sm text-neutral-500'>
          <span>{task.parentTaskId ? 'Sub-item' : 'Work item'}</span>
          {task.serviceName && <ServiceBadge name={task.serviceName} />}
          <SaveState
            pending={update.isPending}
            className='ml-auto'
          />
        </div>
        <Textarea
          id={`${fieldId}-title`}
          aria-label='Title'
          rows={1}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
            if (e.key === 'Escape') {
              setTitle(task.title);
            }
          }}
          onBlur={saveTitle}
          className='-mx-2 min-h-0 resize-none border-transparent px-2 py-1 text-xl leading-snug font-semibold text-balance text-neutral-900 shadow-none hover:bg-neutral-100/80 focus-visible:bg-white md:text-xl'
        />
        <div className='flex flex-wrap items-center gap-2 text-sm'>
          {isService ? (
            <StatusBadge
              kind='case'
              stage={task.stageName ?? null}
              closed={done}
            />
          ) : (
            <StatusBadge kind='task' status={status} />
          )}
          {task.dueAt && (
            <span
              className={cn(
                'flex items-center gap-1.5',
                overdue ? 'font-medium text-red-700' : 'text-neutral-600',
              )}
            >
              <CalendarIcon className='size-3.5' aria-hidden />
              {overdue ? 'Overdue · ' : 'Due '}
              {fmtDate(task.dueAt)}
            </span>
          )}
          {task.recurrence && (
            <span className='flex items-center gap-1.5 text-neutral-600'>
              <RepeatIcon className='size-3.5' aria-hidden />
              {recurrenceLabel(task.recurrence)}
            </span>
          )}
        </div>
        <PartyCard party={party} />
        <div aria-live='polite' className='empty:hidden'>
          {notice && <p className='text-sm text-green-700'>{notice}</p>}
          {error && (
            <p role='alert' className='text-sm text-red-700'>
              {error}
            </p>
          )}
        </div>
      </div>

      <div className='flex flex-col gap-8 px-4 pb-6 sm:px-6'>
        {isService && task.stageId && (
          <section className='flex flex-col gap-3 rounded-xl bg-brand-soft/60 p-4'>
            <SectionHeading>Stage</SectionHeading>
            <StageStepper
              stages={stages}
              currentStageId={task.stageId}
              disabled={update.isPending}
              onMove={setMoveTo}
            />
            <MoveStageDialog
              stage={moveTo}
              from={task.stageName}
              pending={update.isPending}
              onCancel={() => setMoveTo(null)}
              onMove={(stage, comment) => {
                setMoveTo(null);
                save({ stageId: stage.id, comment: comment || undefined });
              }}
            />
          </section>
        )}

        <section aria-label='Properties' className='-mx-2 flex flex-col'>
          {!isService && (
            <Property
              icon={CircleDotIcon}
              label='Status'
              htmlFor={`${fieldId}-status`}
            >
              <Select
                value={pickedWaiting ? 'waiting' : status}
                onValueChange={(v) => {
                  if (v === 'waiting') {
                    setPickedWaiting(true);
                    // Waiting needs a reason; saved when it's filled in.
                    requestAnimationFrame(() => waitingRef.current?.focus());
                    return;
                  }
                  setPickedWaiting(false);
                  save({ status: v as TaskStatus, waitingOn: null });
                }}
              >
                <SelectTrigger
                  id={`${fieldId}-status`}
                  size='sm'
                  className={GHOST}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      <TaskStatusIcon status={s.value} />
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Property>
          )}
          {showWaiting && (
            <Property
              icon={HourglassIcon}
              label='Waiting on'
              htmlFor={`${fieldId}-waiting`}
            >
              <Input
                ref={waitingRef}
                id={`${fieldId}-waiting`}
                value={waitingOn}
                className={cn(GHOST, 'md:text-sm')}
                placeholder='Who or what? e.g. client documents'
                onChange={(e) => setWaitingOn(e.target.value)}
                onBlur={() => {
                  const v = waitingOn.trim();
                  if (v === (task.waitingOn ?? '')) {
                    if (!v) setPickedWaiting(false);
                    return;
                  }
                  save({
                    waitingOn: v || null,
                    ...(v && done ? { status: 'in_progress' as const } : {}),
                  });
                }}
              />
            </Property>
          )}
          <Property
            icon={UserIcon}
            label='Assignee'
            htmlFor={`${fieldId}-assignee`}
          >
            <Select
              value={task.assignedTo ?? ''}
              onValueChange={(v) => save({ assignedTo: v })}
            >
              <SelectTrigger
                id={`${fieldId}-assignee`}
                size='sm'
                className={GHOST}
              >
                <SelectValue placeholder='Unassigned' />
              </SelectTrigger>
              <SelectContent>
                {(staffData?.data ?? []).map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.firstName} {s.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Property>
          <Property
            icon={CalendarIcon}
            label='Due date'
            htmlFor={`${fieldId}-due`}
          >
            <Input
              id={`${fieldId}-due`}
              className={cn(GHOST, 'md:text-sm', !task.dueAt && 'text-neutral-400')}
              type='date'
              defaultValue={toDateInput(task.dueAt)}
              onBlur={(e) => {
                const v = e.target.value;
                if (v !== toDateInput(task.dueAt)) {
                  save({
                    dueAt: v ? new Date(`${v}T12:00:00`).toISOString() : null,
                  });
                }
              }}
            />
          </Property>
          {!isService && (
            <Property
              icon={RepeatIcon}
              label='Repeat'
              htmlFor={`${fieldId}-repeat`}
            >
              <Select
                value={task.recurrence?.freq ?? NO_REPEAT}
                onValueChange={(v) =>
                  save({
                    recurrence:
                      v === NO_REPEAT
                        ? null
                        : {
                            freq: v as RecurrenceFreq,
                            interval: task.recurrence?.interval ?? 1,
                          },
                  })
                }
              >
                <SelectTrigger
                  id={`${fieldId}-repeat`}
                  size='sm'
                  className={GHOST}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_REPEAT}>Does not repeat</SelectItem>
                  <SelectItem value='daily'>Every day</SelectItem>
                  <SelectItem value='weekly'>Every week</SelectItem>
                  <SelectItem value='monthly'>Every month</SelectItem>
                  <SelectItem value='yearly'>Every year</SelectItem>
                </SelectContent>
              </Select>
            </Property>
          )}
          {!isService && !task.parentTaskId && (
            <Property icon={BriefcaseIcon} label='Service'>
              <LinkToService
                serviceId={task.serviceId ?? null}
                onSave={save}
                saving={update.isPending}
              />
            </Property>
          )}
        </section>

        <section className='flex flex-col gap-2'>
          <SectionHeading>
            <Label htmlFor={`${fieldId}-details`} className='text-sm font-semibold'>
              Details
            </Label>
          </SectionHeading>
          <Textarea
            id={`${fieldId}-details`}
            value={details}
            className='min-h-28 bg-neutral-50/60 leading-relaxed md:text-[15px]'
            placeholder='Notes, links or steps for whoever picks this up'
            onChange={(e) => setDetails(e.target.value)}
            onBlur={() =>
              details.trim() !== (task.details ?? '') &&
              save({ details: details.trim() || null })
            }
          />
        </section>

        {!task.parentTaskId && (
          <section className='flex flex-col gap-2'>
            <SectionHeading>Sub-items</SectionHeading>
            <SubItems item={task} />
          </section>
        )}

        <section className='flex flex-col gap-3'>
          <SectionHeading
            action={
              <Segmented
                label='Show activity'
                value={activity}
                onChange={setActivity}
                options={[
                  { value: 'status', label: 'Status changes' },
                  { value: 'all', label: 'All' },
                ]}
              />
            }
          >
            Activity
          </SectionHeading>
          {activity === 'status' ? (
            <StatusLog taskId={task.id} />
          ) : (
            <HistoryTab taskId={task.id} hideFilters />
          )}
        </section>
      </div>

      <footer className='mt-auto flex items-center justify-between gap-3 border-t bg-neutral-50/60 px-4 py-3 text-xs text-neutral-500 sm:px-6'>
        <span>
          Created {fmtDate(task.createdAt)}
          {task.completedAt && ` · Completed ${fmtDate(task.completedAt)}`}
        </span>
        <Button
          variant='ghost'
          size='sm'
          className='cursor-pointer text-red-700 hover:bg-red-50 hover:text-red-800'
          disabled={remove.isPending}
          onClick={async () => {
            if (!confirm('Delete this work item?')) return;
            try {
              await remove.mutateAsync(task.id);
              onClose();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Failed to delete');
            }
          }}
        >
          <TrashIcon /> Delete
        </Button>
      </footer>
    </div>
  );
}

/** Quiet autosave indicator: "Saving…" while a change is in flight. */
function SaveState({
  pending,
  className,
}: {
  pending: boolean;
  className?: string;
}) {
  return (
    <span
      aria-live='polite'
      className={cn(
        'flex items-center gap-1.5 text-xs text-neutral-400',
        className,
      )}
    >
      {pending && (
        <>
          <Loader2 className='size-3 animate-spin' aria-hidden /> Saving…
        </>
      )}
    </span>
  );
}

/** Side sheet to view and edit one task. */
export function TaskSheet({
  taskId,
  onOpenChange,
}: {
  taskId: number | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, isPending, isError, refetch } = useTask(taskId ?? 0);
  const task = data?.task;

  return (
    <Sheet open={taskId !== null} onOpenChange={onOpenChange}>
      <SheetContent className='w-full gap-0 sm:max-w-xl'>
        <SheetHeader className='sr-only'>
          <SheetTitle>{task?.title ?? 'Work item'}</SheetTitle>
          <SheetDescription>
            {task?.parentTaskId ? 'Sub-item' : 'Work item'}
            {task?.assigneeName && `, assigned to ${task.assigneeName}`}
          </SheetDescription>
        </SheetHeader>
        <div className='flex min-h-0 flex-1 flex-col overflow-y-auto'>
          {isError ? (
            <div
              role='alert'
              className='flex items-center gap-2 px-4 pt-14 text-sm sm:px-6'
            >
              Couldn&apos;t load this work item.
              <Button variant='outline' size='sm' onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          ) : isPending ? (
            <div
              role='status'
              aria-label='Loading work item'
              className='flex flex-col gap-3 px-4 pt-6 sm:px-6'
            >
              <Skeleton className='h-4 w-40' />
              <Skeleton className='h-8 w-full' />
              <Skeleton className='h-6 w-32' />
              <Skeleton className='mt-6 h-40 w-full' />
            </div>
          ) : (
            task && (
              <TaskBody
                key={`${task.id}-${task.updatedAt}`}
                task={task}
                onClose={() => onOpenChange(false)}
              />
            )
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
