'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { Loader2, RepeatIcon, TrashIcon } from 'lucide-react';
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
import type { ServiceStage } from '@/lib/types/service-stage';
import type {
  RecurrenceFreq,
  Task,
  TaskStatus,
  UpdateTaskInput,
} from '@/lib/types/task';

const STATUSES: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
];
const NO_REPEAT = 'none';

function toDateInput(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '';
}

function partyLink(t: Task): { href: string; label: string } | null {
  if (t.businessId && t.businessName) {
    return {
      href: t.businessAccountId
        ? `/clients/${t.businessAccountId}/businesses/${t.businessId}`
        : '/businesses',
      label: t.businessName,
    };
  }
  if (t.accountId && t.accountName) {
    return { href: `/clients/${t.accountId}`, label: t.accountName };
  }
  return null;
}

function TaskBody({ task, onClose }: { task: Task; onClose: () => void }) {
  const fieldId = useId();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [title, setTitle] = useState(task.title);
  const [details, setDetails] = useState(task.details ?? '');
  const [waitingOn, setWaitingOn] = useState(task.waitingOn ?? '');
  const [error, setError] = useState<string | null>(null);
  const [moveTo, setMoveTo] = useState<ServiceStage | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
  const isService = !!task.serviceId;
  const { data: stages = [] } = useServiceStages(task.serviceId ?? null);

  return (
    <div className='flex flex-col gap-5 px-4 pb-6 sm:px-6'>
      <div className='flex flex-col gap-1.5'>
        <Label htmlFor={`${fieldId}-title`}>Title</Label>
        <Input
          id={`${fieldId}-title`}
          className='h-10 text-base font-medium md:text-base'
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() =>
            title.trim() &&
            title.trim() !== task.title &&
            save({ title: title.trim() })
          }
        />
      </div>

      <div className='flex flex-wrap items-center gap-2 text-sm'>
        {party && (
          <Link
            href={party.href}
            className='rounded-full border px-2.5 py-0.5 text-purple hover:bg-purple/5'
          >
            {party.label}
          </Link>
        )}
        {task.serviceName && <ServiceBadge name={task.serviceName} />}
        {task.recurrence && (
          <span className='flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-neutral-700'>
            <RepeatIcon size={12} /> {recurrenceLabel(task.recurrence)}
          </span>
        )}
      </div>

      {isService && task.stageId ? (
        <section className='flex flex-col gap-2 rounded-lg border bg-neutral-50 p-3'>
          <h3 className='text-sm font-medium'>Stage</h3>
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
      ) : (
        !task.parentTaskId && (
          <LinkToService onSave={save} saving={update.isPending} />
        )
      )}

      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
        <div className={isService ? 'hidden' : 'flex flex-col gap-1.5'}>
          <Label htmlFor={`${fieldId}-status`}>Status</Label>
          <Select
            value={task.status}
            onValueChange={(v) => save({ status: v as TaskStatus })}
          >
            <SelectTrigger id={`${fieldId}-status`} className='h-10 w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='flex flex-col gap-1.5'>
          <Label htmlFor={`${fieldId}-assignee`}>Assignee</Label>
          <Select
            value={task.assignedTo ?? ''}
            onValueChange={(v) => save({ assignedTo: v })}
          >
            <SelectTrigger id={`${fieldId}-assignee`} className='h-10 w-full'>
              <SelectValue placeholder='Choose' />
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
        <div className='flex flex-col gap-1.5'>
          <Label htmlFor={`${fieldId}-due`}>Due date</Label>
          <Input
            id={`${fieldId}-due`}
            className='h-10 w-full min-w-0'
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
        </div>
        <div className={isService ? 'hidden' : 'flex flex-col gap-1.5'}>
          <Label htmlFor={`${fieldId}-repeat`}>Repeat</Label>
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
            <SelectTrigger id={`${fieldId}-repeat`} className='h-10 w-full'>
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
        </div>
        <div className='flex sm:col-span-2 flex-col gap-1.5'>
          <Label htmlFor={`${fieldId}-waiting`}>Waiting on</Label>
          <Input
            id={`${fieldId}-waiting`}
            value={waitingOn}
            className='h-10'
            placeholder='Client to send documents'
            onChange={(e) => setWaitingOn(e.target.value)}
            onBlur={() =>
              waitingOn.trim() !== (task.waitingOn ?? '') &&
              save({ waitingOn: waitingOn.trim() || null })
            }
          />
        </div>
        <div className='flex sm:col-span-2 flex-col gap-1.5'>
          <Label htmlFor={`${fieldId}-details`}>Details</Label>
          <Textarea
            id={`${fieldId}-details`}
            value={details}
            className='min-h-24'
            placeholder='Add details for the assignee'
            onChange={(e) => setDetails(e.target.value)}
            onBlur={() =>
              details.trim() !== (task.details ?? '') &&
              save({ details: details.trim() || null })
            }
          />
        </div>
      </div>

      <div aria-live='polite' className='empty:hidden'>
        {update.isPending && (
          <p className='flex items-center gap-2 text-xs text-neutral-500'>
            <Loader2 className='size-3 animate-spin' /> Saving…
          </p>
        )}
        {notice && <p className='text-sm text-green-700'>{notice}</p>}
        {error && (
          <p role='alert' className='text-sm text-red-700'>
            {error}
          </p>
        )}
      </div>

      {!task.parentTaskId && (
        <section className='flex flex-col gap-2 border-t pt-4'>
          <h3 className='font-semibold'>Sub-items</h3>
          <SubItems item={task} />
        </section>
      )}

      <section className='flex flex-col gap-2 border-t pt-4'>
        <h3 className='font-semibold'>Status log</h3>
        <StatusLog taskId={task.id} />
      </section>

      <section className='flex flex-col gap-2 border-t pt-4'>
        <h3 className='font-semibold'>History</h3>
        <HistoryTab taskId={task.id} hideFilters />
      </section>

      <div className='flex items-center justify-between border-t pt-4 text-xs text-neutral-500'>
        <span>
          Created {fmtDate(task.createdAt)}
          {task.completedAt && ` · completed ${fmtDate(task.completedAt)}`}
        </span>
        <Button
          variant='outline'
          size='sm'
          className='cursor-pointer text-red-700'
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
      </div>
    </div>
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
        <SheetHeader className='shrink-0 border-b bg-background px-4 py-4 pr-12 sm:px-6 sm:pr-12'>
          <SheetTitle className='break-words text-lg'>
            {task?.title ?? 'Work item'}
          </SheetTitle>
          <SheetDescription>
            {task?.parentTaskId ? 'Sub-item' : 'Work item'}
            {task?.assigneeName && ` · Assigned to ${task.assigneeName}`}
          </SheetDescription>
        </SheetHeader>
        <div className='min-h-0 flex-1 overflow-y-auto pt-4'>
          {isError ? (
            <div
              role='alert'
              className='flex items-center gap-2 px-4 text-sm sm:px-6'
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
              className='space-y-3 px-4 sm:px-6'
            >
              <Skeleton className='h-10 w-full' />
              <Skeleton className='h-20 w-full' />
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
