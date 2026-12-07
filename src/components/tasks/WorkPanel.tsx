'use client';

import { useState } from 'react';
import { BriefcaseIcon, Loader2, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { WorkCard } from '@/components/tasks/WorkCard';
import { useTasks } from '@/hooks/use-tasks';
import { useServiceColor } from '@/hooks/use-service-colors';
import { daysInStage } from '@/lib/work';
import { cn } from '@/lib/utils';

type Filter = 'open' | 'done' | 'all';

/**
 * Service work for one client or business. `strip`: one pill per open
 * service item showing its stage ("Tax return · Review · 3d"). `full`: cards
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
            <button
              key={item.id}
              type='button'
              onClick={() => setSelected(item.id)}
              className='flex max-w-full min-w-0 cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border bg-white px-3 py-1 text-left text-sm hover:border-purple'
              title={`${item.title}: ${item.stageName ?? ''}`}
            >
              <span
                className='size-2 shrink-0 rounded-full'
                style={{ backgroundColor: colorFor(item.serviceName ?? null) }}
              />
              <span className='min-w-0 break-words font-medium text-neutral-900'>
                {item.serviceName ?? item.title}
              </span>
              <span className='min-w-0 break-words text-neutral-500'>
                · {item.stageName ?? '—'} · {daysInStage(item)}d
              </span>
            </button>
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
