'use client';

import { useState } from 'react';
import { BriefcaseIcon, Loader2, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { StageProgress } from '@/components/tasks/StageProgress';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { WorkCard } from '@/components/tasks/WorkCard';
import { useTasks } from '@/hooks/use-tasks';
import { useServiceStages } from '@/hooks/use-service-stages';
import { useServiceColor } from '@/hooks/use-service-colors';
import { daysInStage } from '@/lib/work';
import { cn } from '@/lib/utils';
import type { Task } from '@/lib/types/task';

type Filter = 'open' | 'done' | 'all';

function WorkSummaryItem({
  item,
  color,
  onOpen,
}: {
  item: Task;
  color: string;
  onOpen: () => void;
}) {
  const { data: stages = [] } = useServiceStages(item.serviceId ?? null);

  return (
    <div className='relative flex w-full min-w-0 flex-col gap-1.5 rounded-lg border px-3 py-2 hover:border-brand focus-within:ring-2 focus-within:ring-ring/50 sm:w-80'>
      <button
        type='button'
        onClick={onOpen}
        className='min-w-0 cursor-pointer text-left text-sm focus-visible:outline-none after:absolute after:inset-0 after:rounded-lg'
        title={
          item.stageName ? `${item.title} · ${item.stageName}` : item.title
        }
      >
        <span className='flex min-w-0 items-center gap-2 font-medium text-neutral-900'>
          <span
            className='size-2 shrink-0 rounded-full'
            style={{ backgroundColor: color }}
          />
          <span className='truncate'>{item.serviceName ?? item.title}</span>
        </span>
        <span className='mt-0.5 flex min-w-0 items-center justify-between gap-2 pl-4 text-neutral-600'>
          <span className='truncate'>{item.stageName ?? 'Open'}</span>
          <span
            className='shrink-0 text-xs tabular-nums'
            title='Days in this stage'
          >
            {daysInStage(item)}d
          </span>
        </span>
      </button>
      <StageProgress stages={stages} currentStageId={item.stageId} />
    </div>
  );
}

/**
 * Service work for one client or business. `strip`: compact summaries with
 * the current stage and progress. `full`: cards
 * with an open / finished / all filter.
 */
export function WorkPanel({
  accountId,
  businessId,
  variant,
  onStart,
}: {
  accountId?: number;
  businessId?: number;
} & (
  | { variant: 'strip'; onStart?: () => void }
  | { variant: 'full'; onStart: () => void }
)) {
  const [filter, setFilter] = useState<Filter>('open');
  const [selected, setSelected] = useState<number | null>(null);
  const colorFor = useServiceColor();
  const effective: Filter = variant === 'strip' ? 'open' : filter;
  const { data, isLoading, isError, refetch } = useTasks({
    accountId,
    businessId,
    kind: 'service',
    topLevel: true,
    status:
      effective === 'open' ? 'open' : effective === 'done' ? 'done' : undefined,
    limit: 100,
  });
  const items = data?.tasks ?? [];

  const sheet = (
    <TaskSheet
      taskId={selected}
      onOpenChange={(o) => !o && setSelected(null)}
    />
  );

  if (variant === 'strip') {
    if (!onStart && !isLoading && !isError && items.length === 0) return null;
    return (
      <div className='flex flex-wrap items-center gap-2 rounded-xl border bg-white px-4 py-3'>
        <span className='flex items-center gap-2 text-sm font-medium text-neutral-700'>
          <BriefcaseIcon size={15} /> Work
        </span>
        {isError ? (
          <button
            type='button'
            className='cursor-pointer text-sm text-red-600 hover:underline'
            onClick={() => refetch()}
          >
            Couldn&apos;t load. Retry
          </button>
        ) : isLoading ? (
          <Loader2 className='size-4 animate-spin text-purple' />
        ) : items.length === 0 ? (
          <span className='text-sm text-neutral-500'>
            No open service work.
          </span>
        ) : (
          items.map((item) => (
            <WorkSummaryItem
              key={item.id}
              item={item}
              color={colorFor(item.serviceName ?? null)}
              onOpen={() => setSelected(item.id)}
            />
          ))
        )}
        {onStart && (
          <Button
            variant='ghost'
            size='sm'
            className='ml-auto cursor-pointer text-purple'
            onClick={onStart}
          >
            <PlusIcon /> Start service
          </Button>
        )}
        {sheet}
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-3 rounded-xl border bg-white p-6'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-lg font-semibold'>Service work</h3>
        <div className='flex items-center gap-2'>
          <Segmented
            label='Which work'
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'done', label: 'Finished' },
              { value: 'all', label: 'All' },
            ]}
          />
          <Button size='sm' className='cursor-pointer' onClick={onStart}>
            <PlusIcon /> Start service
          </Button>
        </div>
      </div>
      {isError ? (
        <p className='py-4 text-sm text-neutral-500'>
          Couldn&apos;t load work.{' '}
          <button
            type='button'
            className='cursor-pointer text-purple hover:underline'
            onClick={() => refetch()}
          >
            Retry
          </button>
        </p>
      ) : isLoading ? (
        <Loader2 className='size-4 animate-spin text-purple' />
      ) : items.length === 0 ? (
        <p className='py-6 text-center text-sm text-neutral-500'>
          No service work.
        </p>
      ) : (
        <div className={cn('grid grid-cols-1 gap-3 lg:grid-cols-2')}>
          {items.map((item) => (
            <WorkCard
              key={item.id}
              item={item}
              onClick={() => setSelected(item.id)}
            />
          ))}
        </div>
      )}
      {sheet}
    </div>
  );
}
