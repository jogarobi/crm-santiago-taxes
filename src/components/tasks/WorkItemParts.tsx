'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { ArrowRightIcon, Loader2, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';
import { useHistory } from '@/hooks/use-history';
import { useServices } from '@/hooks/use-services';
import { useServiceStages } from '@/hooks/use-service-stages';
import { useTasks, useUpdateTask } from '@/hooks/use-tasks';
import { cn } from '@/lib/utils';
import type { Task, UpdateTaskInput } from '@/lib/types/task';

/** Every status or stage change of a work item, newest first. */
export function StatusLog({ taskId }: { taskId: number }) {
  const { data, isLoading } = useHistory({ taskId });
  const entries = (data?.pages ?? [])
    .flatMap((p) => p.entries)
    .filter((e) => e.toStatus);

  if (isLoading) return <Loader2 className='size-4 animate-spin text-purple' />;
  if (entries.length === 0) {
    return <p className='text-sm text-neutral-500'>No status changes yet.</p>;
  }
  return (
    <ol className='flex flex-col gap-2'>
      {entries.map((e) => (
        <li key={e.id} className='flex flex-wrap items-center gap-x-2 text-sm'>
          <span className='flex items-center gap-1.5 font-medium text-neutral-900'>
            {e.fromStatus ? (
              <>
                <span className='text-neutral-500'>{e.fromStatus}</span>
                <ArrowRightIcon size={13} className='text-neutral-400' />
              </>
            ) : null}
            {e.toStatus}
          </span>
          <span className='text-xs text-neutral-500'>
            {format(new Date(e.occurredAt), 'MMM d, h:mm a')} ·{' '}
            {e.staffName?.split(' ')[0] ?? 'System'}
          </span>
          {e.body && (
            <p className='mt-0.5 w-full border-l-2 border-neutral-200 pl-2 whitespace-pre-wrap text-neutral-700'>
              {e.body}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Checklist of a work item's sub-items, with "Add sub-item". */
export function SubItems({ item }: { item: Task }) {
  const { data, isLoading } = useTasks({ parentTaskId: item.id, limit: 200 });
  const update = useUpdateTask();
  const [adding, setAdding] = useState(false);
  const subitems = data?.tasks ?? [];
  const doneCount = subitems.filter((s) => s.status === 'done').length;

  return (
    <section className='flex flex-col gap-2'>
      <div className='flex min-h-8 items-center justify-between gap-2'>
        <h3 className='text-sm font-semibold text-neutral-900'>
          Sub-items
          {subitems.length > 0 && (
            <span className='ml-1.5 font-normal text-neutral-400 tabular-nums'>
              {doneCount} of {subitems.length} done
            </span>
          )}
        </h3>
        <Button
          variant='ghost'
          size='sm'
          className='-mr-2 cursor-pointer text-purple'
          onClick={() => setAdding(true)}
        >
          <PlusIcon /> Add
        </Button>
      </div>
      {isLoading ? (
        <Loader2 className='size-4 animate-spin text-purple' />
      ) : subitems.length === 0 ? (
        <p className='text-sm text-neutral-400'>
          Smaller steps to finish this item, each with its own assignee and
          due date.
        </p>
      ) : (
        <ul className='flex flex-col gap-1.5'>
          {subitems.map((s) => {
            const done = s.status === 'done';
            return (
              <li key={s.id} className='flex items-start gap-2.5 text-sm'>
                <Checkbox
                  className='mt-0.5'
                  checked={done}
                  disabled={update.isPending}
                  onCheckedChange={(v) =>
                    update.mutate({
                      taskId: s.id,
                      data: { status: v === true ? 'done' : 'todo' },
                    })
                  }
                  aria-label={`Mark "${s.title}" ${done ? 'not done' : 'done'}`}
                />
                <span className='min-w-0 flex-1'>
                  <span
                    className={cn(
                      'text-neutral-900',
                      done && 'text-neutral-400 line-through',
                    )}
                  >
                    {s.title}
                  </span>
                  <span className='block text-xs text-neutral-500'>
                    {s.assigneeName?.split(' ')[0] ?? 'Unassigned'}
                    {s.dueAt && ` · due ${format(new Date(s.dueAt), 'MMM d')}`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <CreateTaskDialog
        open={adding}
        onOpenChange={setAdding}
        parentTaskId={item.id}
        accountId={item.accountId ?? undefined}
        businessId={item.businessId ?? undefined}
      />
    </section>
  );
}

const NO_SERVICE = 'none';

/**
 * For items without a stage: link or unlink a service. Linking keeps the
 * general statuses; when the service has stages, "Start at …" moves the item
 * into its first stage.
 */
export function LinkToService({
  serviceId,
  onSave,
  saving,
}: {
  serviceId: number | null;
  onSave: (data: UpdateTaskInput) => void;
  saving: boolean;
}) {
  const { data: servicesData } = useServices({ isActive: true, limit: 100 });
  const { data: stages, isLoading } = useServiceStages(serviceId);
  const first = stages?.[0];

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Select
        value={serviceId ? String(serviceId) : NO_SERVICE}
        disabled={saving}
        onValueChange={(v) =>
          onSave({ serviceId: v === NO_SERVICE ? null : Number(v) })
        }
      >
        <SelectTrigger size='sm' className='h-9 w-56 max-w-full'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_SERVICE}>No service</SelectItem>
          {(servicesData?.services ?? []).map((s) => (
            <SelectItem key={s.id} value={String(s.id)}>
              {s.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {serviceId &&
        (isLoading ? (
          <Loader2 className='size-4 animate-spin text-purple' />
        ) : (
          first && (
            <Button
              size='sm'
              variant='outline'
              disabled={saving}
              onClick={() => onSave({ stageId: first.id })}
            >
              Start at {first.name}
            </Button>
          )
        ))}
    </div>
  );
}
