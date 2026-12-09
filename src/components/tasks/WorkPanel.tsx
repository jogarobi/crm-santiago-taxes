'use client';

import { useState } from 'react';
import {
  Loader2,
  MessageSquarePlusIcon,
  PlusIcon,
  StickyNoteIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { WorkCard } from '@/components/tasks/WorkCard';
import { useTasks } from '@/hooks/use-tasks';
import { cn } from '@/lib/utils';

type Filter = 'open' | 'done' | 'all';

/**
 * Work for one client or business. `strip`: "Where things stand", every open
 * top-level item as a card (service items first). `full`: service work cards
 * with an open / finished / all filter.
 */
export function WorkPanel({
  accountId,
  businessId,
  variant,
  onStart,
  onLogTouchpoint,
  onAddNote,
}: {
  accountId?: number;
  businessId?: number;
  /** Strip only: quick actions shown next to "New work item". */
  onLogTouchpoint?: () => void;
  onAddNote?: () => void;
} & (
  | { variant: 'strip'; onStart?: () => void }
  | { variant: 'full'; onStart: () => void }
)) {
  const [filter, setFilter] = useState<Filter>('open');
  const [selected, setSelected] = useState<number | null>(null);
  const effective: Filter = variant === 'strip' ? 'open' : filter;
  const { data, isLoading, isError, refetch } = useTasks({
    accountId,
    businessId,
    kind: variant === 'strip' ? undefined : 'service',
    topLevel: true,
    status:
      effective === 'open' ? 'open' : effective === 'done' ? 'done' : undefined,
    limit: 100,
  });
  const items = data?.tasks ?? [];
  // Service items first; the list keeps its own order within each group.
  const stripItems = [
    ...items.filter((t) => t.stageId),
    ...items.filter((t) => !t.stageId),
  ];

  const sheet = (
    <TaskSheet
      taskId={selected}
      onOpenChange={(o) => !o && setSelected(null)}
    />
  );

  if (variant === 'strip') {
    if (!onStart && !isLoading && !isError && items.length === 0) return null;
    return (
      <section className='flex flex-col gap-3' aria-labelledby='work-strip'>
        <div className='flex items-center justify-between gap-2'>
          <h3 id='work-strip' className='text-base font-semibold'>
            Open work
          </h3>
          <div className='flex flex-wrap items-center justify-end gap-2'>
            {onLogTouchpoint && (
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={onLogTouchpoint}
              >
                <MessageSquarePlusIcon /> Log touchpoint
              </Button>
            )}
            {onAddNote && (
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={onAddNote}
              >
                <StickyNoteIcon /> Add note
              </Button>
            )}
            {onStart && (
              <Button
                variant='outline'
                size='sm'
                className='cursor-pointer'
                onClick={onStart}
              >
                <PlusIcon /> New work item
              </Button>
            )}
          </div>
        </div>
        {isError ? (
          <p className='rounded-xl border bg-white px-4 py-3 text-sm text-neutral-500'>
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
          <p className='rounded-xl border bg-white px-4 py-3 text-sm text-neutral-500'>
            No open work.
          </p>
        ) : (
          <div className='flex flex-col gap-3'>
            {stripItems.map((item) => (
              <WorkCard
                key={item.id}
                item={item}
                onClick={() => setSelected(item.id)}
              />
            ))}
          </div>
        )}
        {sheet}
      </section>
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
            <PlusIcon /> New work item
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
