'use client';

import { useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  TrashIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useCaseStageMutations } from '@/hooks/use-cases';
import { cn } from '@/lib/utils';
import type { CaseDetail, ServiceStage } from '@/lib/types/case';

function errorText(e: unknown) {
  return e instanceof Error ? e.message : 'Something went wrong';
}

function StageRow({
  stage,
  index,
  count,
  isCurrent,
  m,
  onMove,
  onError,
}: {
  stage: ServiceStage;
  index: number;
  count: number;
  isCurrent: boolean;
  m: ReturnType<typeof useCaseStageMutations>;
  onMove: (from: number, to: number) => void;
  onError: (message: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(stage.name);

  const run = async (fn: () => Promise<unknown>) => {
    onError(null);
    try {
      await fn();
    } catch (e) {
      onError(errorText(e));
    }
  };
  const saveName = () =>
    run(async () => {
      if (name.trim() && name.trim() !== stage.name) {
        await m.updateStage.mutateAsync({ id: stage.id, name });
      }
      setEditing(false);
    });

  return (
    <li
      className={cn(
        'flex items-center gap-2 rounded-lg border bg-background px-3 py-2',
        isCurrent && 'border-brand/40 bg-brand-soft/40',
      )}
    >
      <span className='w-5 text-sm text-neutral-500 tabular-nums'>
        {index + 1}.
      </span>
      {editing ? (
        <>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className='h-8 flex-1'
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveName();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
          <Button
            size='sm'
            variant='outline'
            className='h-8'
            aria-label='Save stage name'
            onClick={saveName}
          >
            <CheckIcon />
          </Button>
        </>
      ) : (
        <>
          <span className='min-w-0 flex-1 truncate text-sm font-medium'>
            {stage.name}
            {isCurrent && (
              <span className='ml-2 text-xs font-normal text-brand'>
                Current
              </span>
            )}
          </span>
          <button
            type='button'
            aria-label={`Rename ${stage.name}`}
            onClick={() => {
              setName(stage.name);
              setEditing(true);
            }}
            className='cursor-pointer text-neutral-400 hover:text-brand'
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
            run(() => m.updateStage.mutateAsync({ id: stage.id, isTerminal: v }))
          }
        />
      </label>
      <button
        type='button'
        aria-label='Move up'
        disabled={index === 0 || m.reorderStages.isPending}
        onClick={() => onMove(index, index - 1)}
        className='cursor-pointer text-neutral-400 hover:text-brand disabled:opacity-30'
      >
        <ArrowUpIcon size={14} />
      </button>
      <button
        type='button'
        aria-label='Move down'
        disabled={index === count - 1 || m.reorderStages.isPending}
        onClick={() => onMove(index, index + 1)}
        className='cursor-pointer text-neutral-400 hover:text-brand disabled:opacity-30'
      >
        <ArrowDownIcon size={14} />
      </button>
      <button
        type='button'
        aria-label={`Delete ${stage.name}`}
        disabled={isCurrent || count === 1}
        title={isCurrent ? 'The case is in this stage' : 'Delete stage'}
        onClick={() => {
          if (confirm(`Delete the "${stage.name}" stage from this case?`)) {
            run(() => m.deleteStage.mutateAsync(stage.id));
          }
        }}
        className='cursor-pointer text-neutral-400 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30'
      >
        <TrashIcon size={14} />
      </button>
    </li>
  );
}

/**
 * Edits one case's own stages: rename, mark final, reorder, delete, add, or
 * go back to the service's stages. Only for customized cases.
 */
export function CaseStagesEditor({ c }: { c: CaseDetail }) {
  const m = useCaseStageMutations(c.id);
  const [newStage, setNewStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const move = async (from: number, to: number) => {
    const order = c.stages.map((s) => s.id);
    const [id] = order.splice(from, 1);
    order.splice(to, 0, id);
    setError(null);
    try {
      await m.reorderStages.mutateAsync(order);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const add = async () => {
    const name = newStage.trim();
    if (!name) return;
    setError(null);
    try {
      await m.addStage.mutateAsync({ name });
      setNewStage('');
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className='flex flex-col gap-3 rounded-xl border border-dashed p-3'>
      <p className='text-xs text-neutral-500'>
        These stages apply to this case only. Changes to the service&apos;s
        stages won&apos;t affect it.
      </p>
      <ol className='flex flex-col gap-1.5'>
        {c.stages.map((s, i) => (
          <StageRow
            key={s.id}
            stage={s}
            index={i}
            count={c.stages.length}
            isCurrent={s.id === c.stageId}
            m={m}
            onMove={move}
            onError={setError}
          />
        ))}
      </ol>
      <div className='flex items-center gap-2'>
        <Input
          value={newStage}
          onChange={(e) => setNewStage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder='New stage name'
          className='h-9 flex-1'
        />
        <Button
          variant='outline'
          size='sm'
          disabled={!newStage.trim() || m.addStage.isPending}
          onClick={add}
        >
          <PlusIcon /> Add stage
        </Button>
      </div>
      {error && <p className='text-xs text-red-600'>{error}</p>}
      <Button
        variant='ghost'
        size='sm'
        className='self-start text-neutral-500'
        disabled={m.reset.isPending}
        onClick={async () => {
          if (
            !confirm(
              "Go back to the service's stages? This case's own stages will be removed.",
            )
          )
            return;
          setError(null);
          try {
            await m.reset.mutateAsync();
          } catch (e) {
            setError(errorText(e));
          }
        }}
      >
        <RotateCcwIcon /> Use the service&apos;s stages
      </Button>
    </div>
  );
}
