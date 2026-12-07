'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { WorkCard } from '@/components/tasks/WorkCard';
import { useTasks } from '@/hooks/use-tasks';
import { useStalledCaseDays } from '@/hooks/use-settings';
import { Card } from '@/components/home/ui';

/** Open service work with no stage change and no history for N days. */
export function StalledCases() {
  const days = useStalledCaseDays();
  const { data, isLoading } = useTasks({
    stalled: true,
    topLevel: true,
    limit: 50,
  });
  const items = data?.tasks ?? [];
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <Card className='flex flex-col gap-3'>
      <div className='flex items-center justify-between'>
        <h2 className='font-semibold text-neutral-900'>Stalled work</h2>
        <Link
          href='/settings'
          className='text-xs text-neutral-500 hover:underline'
        >
          No movement in {days}+ days
        </Link>
      </div>
      {isLoading ? (
        <Loader2 className='size-4 animate-spin text-purple' />
      ) : items.length === 0 ? (
        <p className='py-4 text-sm text-neutral-500'>Nothing stalled.</p>
      ) : (
        <div className='flex flex-col gap-2'>
          {items.slice(0, 4).map((item) => (
            <WorkCard
              key={item.id}
              item={item}
              showParty
              onClick={() => setSelected(item.id)}
            />
          ))}
          {items.length > 4 && (
            <p className='text-xs text-neutral-500'>
              and {items.length - 4} more
            </p>
          )}
        </div>
      )}
      <TaskSheet
        taskId={selected}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </Card>
  );
}
