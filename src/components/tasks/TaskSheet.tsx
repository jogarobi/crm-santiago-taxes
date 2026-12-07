'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, RepeatIcon, TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import {
  LinkToService,
  StatusLog,
  SubItems,
} from '@/components/tasks/WorkItemParts';
import { fmtDate } from '@/lib/dates';
import { recurrenceLabel } from '@/lib/tasks';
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
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [title, setTitle] = useState(task.title);
  const [details, setDetails] = useState(task.details ?? '');
  const [waitingOn, setWaitingOn] = useState(task.waitingOn ?? '');
  const [error, setError] = useState<string | null>(null);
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
    <div className='flex flex-col gap-5 px-4 pb-8'>
      <div className='flex flex-col gap-1.5'>
        <Label>Title</Label>
        <Input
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
        <section className='flex flex-col gap-2'>
          <Label>Stage</Label>
          <StageStepper
            stages={stages}
            currentStageId={task.stageId}
            disabled={update.isPending}
            onMove={(stage) => {
              if (
                stage.isTerminal &&
                !confirm(`Move to "${stage.name}"? This finishes the item.`)
              )
                return;
              save({ stageId: stage.id });
            }}
          />
        </section>
      ) : (
        !task.parentTaskId && (
          <LinkToService onSave={save} saving={update.isPending} />
        )
      )}

      <div className='grid grid-cols-2 gap-4'>
        <div className={isService ? 'hidden' : 'flex flex-col gap-1.5'}>
          <Label>Status</Label>
          <Select
            value={task.status}
            onValueChange={(v) => save({ status: v as TaskStatus })}
          >
            <SelectTrigger>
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
          <Label>Assignee</Label>
          <Select
            value={task.assignedTo ?? ''}
            onValueChange={(v) => save({ assignedTo: v })}
          >
            <SelectTrigger>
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
          <Label>Due date</Label>
          <Input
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
          <Label>Repeat</Label>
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
            <SelectTrigger>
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
        <div className='col-span-2 flex flex-col gap-1.5'>
          <Label>Waiting on</Label>
          <Input
            value={waitingOn}
            placeholder='Leave empty if not waiting, e.g. "Client to send 1099"'
            onChange={(e) => setWaitingOn(e.target.value)}
            onBlur={() =>
              waitingOn.trim() !== (task.waitingOn ?? '') &&
              save({ waitingOn: waitingOn.trim() || null })
            }
          />
        </div>
        <div className='col-span-2 flex flex-col gap-1.5'>
          <Label>Details</Label>
          <Textarea
            value={details}
            className='min-h-28'
            onChange={(e) => setDetails(e.target.value)}
            onBlur={() =>
              details.trim() !== (task.details ?? '') &&
              save({ details: details.trim() || null })
            }
          />
        </div>
      </div>

      {update.isPending && (
        <p className='flex items-center gap-2 text-xs text-neutral-500'>
          <Loader2 className='size-3 animate-spin' /> Saving…
        </p>
      )}
      {notice && <p className='text-sm text-green-700'>{notice}</p>}
      {error && <p className='text-sm text-red-600'>{error}</p>}

      {!task.parentTaskId && (
        <section className='flex flex-col gap-2'>
          <h3 className='font-semibold'>Sub-items</h3>
          <SubItems item={task} />
        </section>
      )}

      <section className='flex flex-col gap-2'>
        <h3 className='font-semibold'>Status log</h3>
        <StatusLog taskId={task.id} />
      </section>

      <section className='flex flex-col gap-2'>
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
  const { data, isLoading } = useTask(taskId ?? 0);
  const task = data?.task;

  return (
    <Sheet open={taskId !== null} onOpenChange={onOpenChange}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-xl'>
        <SheetHeader>
          <SheetTitle>
            {task?.parentTaskId ? 'Sub-item' : 'Work item'}
          </SheetTitle>
          <SheetDescription>
            {task?.assigneeName ? `Assigned to ${task.assigneeName}` : ''}
          </SheetDescription>
        </SheetHeader>
        {isLoading || !task ? (
          <div className='flex items-center gap-2 p-4 text-sm text-neutral-500'>
            <Loader2 className='size-4 animate-spin' /> Loading…
          </div>
        ) : (
          <TaskBody
            key={`${task.id}-${task.updatedAt}`}
            task={task}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
