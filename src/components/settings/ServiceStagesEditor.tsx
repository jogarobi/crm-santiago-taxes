'use client';

import { useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  FlagIcon,
  GripVerticalIcon,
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
import { useServices } from '@/hooks/use-services';
import { useStaff } from '@/hooks/use-staff';
import {
  useServiceStageMutations,
  useServiceStages,
  useServiceTemplates,
} from '@/hooks/use-service-stages';
import { cn } from '@/lib/utils';
import type { ServiceStage, ServiceTaskTemplate } from '@/lib/types/case';

const CASE_OWNER = 'owner';

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong';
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
        <div key={t.id} className='flex items-center gap-2 text-sm text-neutral-700'>
          <span className='size-1.5 rounded-full bg-neutral-300' />
          <span className='flex-1'>{t.title}</span>
          <span className='text-xs text-neutral-500'>
            due +{t.offsetDays}d · {staffName(t.assignStaffId)}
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
      <div className='flex items-center gap-2'>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder='Add a task, e.g. "Request W-2s"'
          className='h-8 flex-1 text-sm'
          onKeyDown={(e) => e.key === 'Enter' && title.trim() && add()}
        />
        <Input
          type='number'
          min={0}
          value={offsetDays}
          onChange={(e) => setOffsetDays(e.target.value)}
          className='h-8 w-20 text-sm'
          title='Due after this many days'
        />
        <Select value={assignee} onValueChange={setAssignee}>
          <SelectTrigger className='h-8 w-40 text-sm'>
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
        <Button
          size='sm'
          variant='outline'
          className='h-8 cursor-pointer'
          disabled={!title.trim() || m.addTemplate.isPending}
          onClick={add}
        >
          <PlusIcon />
        </Button>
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
        'flex flex-col gap-3 rounded-lg border bg-white p-3',
        isDragOver && 'border-purple'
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
              title='Rename'
              onClick={() => {
                setName(stage.name);
                setEditing(true);
              }}
              className='cursor-pointer text-neutral-400 hover:text-purple'
            >
              <PencilIcon size={14} />
            </button>
          </>
        )}
        <label className='flex items-center gap-1.5 text-xs text-neutral-600'>
          Final
          <Switch
            checked={stage.isTerminal}
            onCheckedChange={(v) =>
              run(() => m.updateStage.mutateAsync({ id: stage.id, isTerminal: v }))
            }
          />
        </label>
        <button
          type='button'
          title='Move up'
          disabled={index === 0}
          onClick={() => onMove(index, index - 1)}
          className='cursor-pointer text-neutral-400 hover:text-purple disabled:opacity-30'
        >
          <ArrowUpIcon size={14} />
        </button>
        <button
          type='button'
          title='Move down'
          disabled={index === count - 1}
          onClick={() => onMove(index, index + 1)}
          className='cursor-pointer text-neutral-400 hover:text-purple disabled:opacity-30'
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
      <TemplateList serviceId={serviceId} stageId={stage.id} templates={templates} />
    </li>
  );
}

function StagesPanel({ serviceId }: { serviceId: number }) {
  const { data: stages, isLoading } = useServiceStages(serviceId);
  const { data: templates } = useServiceTemplates(serviceId);
  const m = useServiceStageMutations(serviceId);
  const [newStage, setNewStage] = useState('');
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = stages ?? [];
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= list.length) return;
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

  if (isLoading) {
    return (
      <div className='flex items-center gap-2 py-8 text-sm text-neutral-500'>
        <Loader2 className='size-4 animate-spin' /> Loading stages...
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
            No stages yet. Cases can&apos;t be opened for this service until it has at
            least one. Mark the last one as final: moving a case there closes it.
          </p>
        )}
        <ol className='flex flex-col gap-2' onDragEnd={() => setDragOver(null)}>
          {list.map((stage, index) => (
            <StageRow
              key={stage.id}
              serviceId={serviceId}
              stage={stage}
              index={index}
              count={list.length}
              templates={(templates ?? []).filter((t) => t.stageId === stage.id)}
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
            value={newStage}
            onChange={(e) => setNewStage(e.target.value)}
            placeholder='New stage name'
            className='max-w-xs'
            onKeyDown={(e) => e.key === 'Enter' && newStage.trim() && add()}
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

/** Settings → Services & stages: per-service stages and task templates. */
export function ServiceStagesEditor() {
  const { data: servicesData, isLoading } = useServices({ limit: 100 });
  const services = (servicesData?.services ?? []).slice().sort((a, b) =>
    (a.name ?? '').localeCompare(b.name ?? '')
  );
  const [selected, setSelected] = useState<number | null>(null);
  const current = selected ?? services[0]?.id ?? null;

  return (
    <div className='overflow-hidden rounded-lg border bg-white'>
      <div className='border-b p-6'>
        <h2 className='text-xl font-semibold'>Services &amp; stages</h2>
        <p className='mt-1 text-sm text-neutral-600'>
          The steps a case goes through for each service, and the tasks created
          automatically along the way. Drag stages to reorder them.
        </p>
      </div>
      {isLoading ? (
        <div className='flex items-center gap-2 p-6 text-sm text-neutral-500'>
          <Loader2 className='size-4 animate-spin' /> Loading services...
        </div>
      ) : (
        <div className='grid grid-cols-[240px_1fr]'>
          <ul className='max-h-[640px] overflow-y-auto border-r py-2'>
            {services.map((s) => (
              <li key={s.id}>
                <button
                  type='button'
                  onClick={() => setSelected(s.id)}
                  className={cn(
                    'w-full cursor-pointer px-4 py-2 text-left text-sm hover:bg-neutral-50',
                    current === s.id && 'bg-purple/5 font-medium text-purple',
                    !s.isActive && 'text-neutral-400'
                  )}
                >
                  {s.name}
                  {!s.isActive && ' (inactive)'}
                </button>
              </li>
            ))}
          </ul>
          <div className='p-6'>
            {current ? (
              <StagesPanel key={current} serviceId={current} />
            ) : (
              <p className='text-sm text-neutral-500'>No services yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
