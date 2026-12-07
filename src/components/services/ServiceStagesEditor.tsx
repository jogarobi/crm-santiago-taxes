'use client';

import { useId, useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  FlagIcon,
  GripVerticalIcon,
  ListOrderedIcon,
  Loader2,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useUpdateService } from '@/hooks/use-services';
import { useStaff } from '@/hooks/use-staff';
import {
  useServiceStageMutations,
  useServiceStages,
  useServiceTemplates,
} from '@/hooks/use-service-stages';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import type { Service } from '@/lib/types/service';
import { cn } from '@/lib/utils';
import type { ServiceStage, ServiceTaskTemplate } from '@/lib/types/case';

const CASE_OWNER = 'owner';

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong';
}

/** "Due the same day", "Due 1 day later", "Due 5 days later". */
function dueText(days: number) {
  if (days === 0) return 'Due the same day';
  return `Due ${days} day${days === 1 ? '' : 's'} later`;
}

function TemplateList({
  serviceId,
  stageId,
  templates,
}: {
  serviceId: number;
  stageId: number | null;
  templates: ServiceTaskTemplate[];
}) {
  const m = useServiceStageMutations(serviceId);
  const { data: staffData } = useStaff({ pageSize: 100 });
  const staff = staffData?.data ?? [];
  const [title, setTitle] = useState('');
  const [offsetDays, setOffsetDays] = useState('0');
  const [assignee, setAssignee] = useState(CASE_OWNER);
  const [error, setError] = useState<string | null>(null);
  const ids = useId();

  const staffName = (id: number | null) => {
    if (id === null) return 'Case owner';
    const s = staff.find((x) => x.id === id);
    return s ? `${s.firstName} ${s.lastName}` : `Staff #${id}`;
  };

  const add = async () => {
    setError(null);
    try {
      await m.addTemplate.mutateAsync({
        title,
        stageId,
        offsetDays: Number(offsetDays) || 0,
        assignStaffId: assignee === CASE_OWNER ? null : Number(assignee),
      });
      setTitle('');
      setOffsetDays('0');
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className='flex flex-col gap-2 pl-8'>
      {templates.map((t) => (
        <div
          key={t.id}
          className='flex items-center gap-2 text-sm text-neutral-700'
        >
          <span className='size-1.5 rounded-full bg-neutral-300' />
          <span className='flex-1'>{t.title}</span>
          <span className='text-xs text-neutral-500'>
            {dueText(t.offsetDays)} · {staffName(t.assignStaffId)}
          </span>
          <button
            type='button'
            title='Remove task'
            onClick={() => m.deleteTemplate.mutate(t.id)}
            className='cursor-pointer text-neutral-300 hover:text-red-500'
          >
            <XIcon size={14} />
          </button>
        </div>
      ))}
      <div className='flex flex-col gap-2 rounded-lg bg-neutral-50 p-2.5'>
        <Input
          aria-label='New task'
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder='New task, e.g. "Request W-2s"'
          className='h-9 bg-background text-sm'
          onKeyDown={(e) => e.key === 'Enter' && title.trim() && add()}
        />
        <div className='flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-600'>
          <label htmlFor={`${ids}-days`} className='flex items-center gap-2'>
            Due in
            <Input
              id={`${ids}-days`}
              type='number'
              min={0}
              inputMode='numeric'
              value={offsetDays}
              onChange={(e) => setOffsetDays(e.target.value)}
              className='h-8 w-16 bg-background text-sm tabular-nums'
            />
            {offsetDays === '1' ? 'day' : 'days'}
            {offsetDays === '0' && (
              <span className='text-xs text-neutral-400'>(same day)</span>
            )}
          </label>
          <label htmlFor={`${ids}-assignee`} className='flex items-center gap-2'>
            Assign to
            <Select value={assignee} onValueChange={setAssignee}>
              <SelectTrigger
                id={`${ids}-assignee`}
                className='h-8 w-40 bg-background text-sm'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={CASE_OWNER}>Case owner</SelectItem>
                {staff.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.firstName} {s.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <Button
            size='sm'
            variant='outline'
            className='ml-auto h-8 cursor-pointer bg-background'
            disabled={!title.trim() || m.addTemplate.isPending}
            onClick={add}
          >
            <PlusIcon /> Add task
          </Button>
        </div>
      </div>
      {error && <p className='text-xs text-red-600'>{error}</p>}
    </div>
  );
}

function StageRow({
  serviceId,
  stage,
  index,
  count,
  templates,
  onMove,
  onDragStart,
  onDrop,
  isDragOver,
  onDragOver,
}: {
  serviceId: number;
  stage: ServiceStage;
  index: number;
  count: number;
  templates: ServiceTaskTemplate[];
  onMove: (from: number, to: number) => void;
  onDragStart: () => void;
  onDrop: () => void;
  isDragOver: boolean;
  onDragOver: () => void;
}) {
  const m = useServiceStageMutations(serviceId);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(stage.name);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <li
      draggable={!editing}
      onDragStart={onDragStart}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver();
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      className={cn(
        'flex flex-col gap-3 rounded-lg border bg-background p-3',
        isDragOver && 'border-brand',
      )}
    >
      <div className='flex items-center gap-2'>
        <GripVerticalIcon size={16} className='cursor-grab text-neutral-400' />
        <span className='w-6 text-sm text-neutral-500'>{index + 1}.</span>
        {editing ? (
          <>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className='h-8 flex-1'
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter')
                  run(async () => {
                    await m.updateStage.mutateAsync({ id: stage.id, name });
                    setEditing(false);
                  });
                if (e.key === 'Escape') setEditing(false);
              }}
            />
            <Button
              size='sm'
              variant='outline'
              className='h-8 cursor-pointer'
              aria-label='Save stage name'
              onClick={() =>
                run(async () => {
                  await m.updateStage.mutateAsync({ id: stage.id, name });
                  setEditing(false);
                })
              }
            >
              <CheckIcon />
            </Button>
          </>
        ) : (
          <>
            <span className='flex-1 font-medium'>{stage.name}</span>
            {stage.isTerminal && (
              <span className='flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700'>
                <FlagIcon size={12} /> Final
              </span>
            )}
            <button
              type='button'
              aria-label={`Rename ${stage.name}`}
              onClick={() => {
                setName(stage.name);
                setEditing(true);
              }}
              className='cursor-pointer text-muted-foreground hover:text-brand'
            >
              <PencilIcon size={14} />
            </button>
          </>
        )}
        <label className='flex items-center gap-1.5 text-xs text-neutral-600'>
          Final
          <Switch
            checked={stage.isTerminal}
            disabled={m.updateStage.isPending}
            onCheckedChange={(v) =>
              run(() =>
                m.updateStage.mutateAsync({ id: stage.id, isTerminal: v }),
              )
            }
          />
        </label>
        <button
          type='button'
          title='Move up'
          disabled={index === 0}
          onClick={() => onMove(index, index - 1)}
          className='cursor-pointer text-neutral-400 hover:text-brand disabled:opacity-30'
        >
          <ArrowUpIcon size={14} />
        </button>
        <button
          type='button'
          title='Move down'
          disabled={index === count - 1}
          onClick={() => onMove(index, index + 1)}
          className='cursor-pointer text-neutral-400 hover:text-brand disabled:opacity-30'
        >
          <ArrowDownIcon size={14} />
        </button>
        <button
          type='button'
          title='Delete stage'
          onClick={() => {
            if (confirm(`Delete the "${stage.name}" stage and its tasks?`)) {
              run(() => m.deleteStage.mutateAsync(stage.id));
            }
          }}
          className='cursor-pointer text-neutral-400 hover:text-red-500'
        >
          <TrashIcon size={14} />
        </button>
      </div>
      {error && <p className='pl-8 text-xs text-red-600'>{error}</p>}
      <TemplateList
        serviceId={serviceId}
        stageId={stage.id}
        templates={templates}
      />
    </li>
  );
}

/** Service colors: hues validated together (dataviz validator, light). */
const SERVICE_SWATCHES = [
  '#5b4bc4',
  '#1f9d74',
  '#e0663a',
  '#3b8fe0',
  '#d6487e',
  '#a87b12',
  '#0e9aa7',
  '#6b7280',
];

function ServiceColorPicker({
  serviceId,
  color,
}: {
  serviceId: number;
  color: string | null;
}) {
  const update = useUpdateService();
  const [error, setError] = useState<string | null>(null);
  return (
    <section className='flex flex-col gap-2'>
      <h4 className='text-sm font-semibold'>Color</h4>
      <p className='text-xs text-neutral-500'>
        Used for this service&apos;s dots, bars and badges across the app.
        Related services can share a color.
      </p>
      <div className='flex flex-wrap items-center gap-2'>
        {SERVICE_SWATCHES.map((c) => (
          <button
            key={c}
            type='button'
            aria-label={`Use color ${c}`}
            aria-pressed={color === c}
            disabled={update.isPending}
            onClick={async () => {
              setError(null);
              try {
                await update.mutateAsync({ serviceId, data: { color: c } });
              } catch (e) {
                setError(errorText(e));
              }
            }}
            className={cn(
              'size-7 cursor-pointer rounded-full ring-offset-2 transition-transform hover:scale-110',
              color === c && 'ring-2 ring-neutral-900',
            )}
            style={{ backgroundColor: c }}
          />
        ))}
        {update.isPending && (
          <Loader2 className='size-4 animate-spin text-neutral-400' />
        )}
      </div>
      {error && <p className='text-xs text-red-600'>{error}</p>}
    </section>
  );
}

function StagesPanel({ serviceId }: { serviceId: number }) {
  const stageQuery = useServiceStages(serviceId);
  const templateQuery = useServiceTemplates(serviceId);
  const { data: stages } = stageQuery;
  const { data: templates } = templateQuery;
  const m = useServiceStageMutations(serviceId);
  const [newStage, setNewStage] = useState('');
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = stages ?? [];
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= list.length || m.reorderStages.isPending) return;
    setError(null);
    const order = list.map((s) => s.id);
    const [id] = order.splice(from, 1);
    order.splice(to, 0, id);
    m.reorderStages.mutate(order, { onError: (e) => setError(errorText(e)) });
  };

  const add = async () => {
    setError(null);
    try {
      await m.addStage.mutateAsync({ name: newStage });
      setNewStage('');
    } catch (e) {
      setError(errorText(e));
    }
  };

  if (stageQuery.isLoading || templateQuery.isLoading) {
    return (
      <div className='flex items-center gap-2 py-8 text-sm text-neutral-500'>
        <Loader2 className='size-4 animate-spin' /> Loading stages...
      </div>
    );
  }

  if (stageQuery.isError || templateQuery.isError) {
    return (
      <div className='flex flex-wrap items-center gap-3'>
        <p role='alert' className='text-sm text-destructive'>
          Couldn&apos;t load stages and task templates.
        </p>
        <Button variant='outline' size='sm' onClick={() => {
          void stageQuery.refetch();
          void templateQuery.refetch();
        }}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-5'>
      <section className='flex flex-col gap-2'>
        <h4 className='text-sm font-semibold'>Tasks when a case opens</h4>
        <TemplateList
          serviceId={serviceId}
          stageId={null}
          templates={(templates ?? []).filter((t) => t.stageId === null)}
        />
      </section>

      <section className='flex flex-col gap-2'>
        <h4 className='text-sm font-semibold'>Stages</h4>
        {list.length === 0 && (
          <p className='text-sm text-neutral-500'>
            No stages yet. Cases can&apos;t be opened for this service until it
            has at least one. Mark the last one as final: moving a case there
            closes it.
          </p>
        )}
        <ol
          className='flex flex-col gap-2'
          onDragEnd={() => {
            setDragFrom(null);
            setDragOver(null);
          }}
        >
          {list.map((stage, index) => (
            <StageRow
              key={stage.id}
              serviceId={serviceId}
              stage={stage}
              index={index}
              count={list.length}
              templates={(templates ?? []).filter(
                (t) => t.stageId === stage.id,
              )}
              onMove={move}
              onDragStart={() => setDragFrom(index)}
              onDragOver={() => setDragOver(index)}
              isDragOver={dragOver === index && dragFrom !== index}
              onDrop={() => {
                if (dragFrom !== null) move(dragFrom, index);
                setDragFrom(null);
                setDragOver(null);
              }}
            />
          ))}
        </ol>
        <div className='flex items-center gap-2'>
          <Input
            aria-label='New stage name'
            value={newStage}
            onChange={(e) => setNewStage(e.target.value)}
            placeholder='New stage name'
            className='max-w-xs'
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newStage.trim() && !m.addStage.isPending) void add();
            }}
          />
          <Button
            variant='outline'
            className='cursor-pointer'
            disabled={!newStage.trim() || m.addStage.isPending}
            onClick={add}
          >
            <PlusIcon /> Add stage
          </Button>
        </div>
        {error && <p className='text-sm text-red-600'>{error}</p>}
      </section>
    </div>
  );
}

export function ServiceStagesEditor({ service }: { service: Service }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant='outline'
          size='sm'
          aria-label={`Manage stages for ${service.name}`}
        >
          <ListOrderedIcon />
          Stages
        </Button>
      </SheetTrigger>
      <SheetContent className='w-full gap-0 sm:max-w-xl'>
        <SheetHeader className='border-b px-4 pr-12 sm:px-6'>
          <SheetTitle className='text-lg'>{service.name}</SheetTitle>
          <SheetDescription>
            The base stages and tasks every case of this service starts with. A single case can have its own stages: use Customize stages on the case.
          </SheetDescription>
        </SheetHeader>
        <div className='min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6'>
          <ServiceColorPicker serviceId={service.id} color={service.color ?? null} />
          <StagesPanel serviceId={service.id} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
