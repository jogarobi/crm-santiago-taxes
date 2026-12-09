'use client';

import { ArrowRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HistoryTab } from '@/components/HistoryTab';
import type { Note } from '@/lib/types/note';

/** The latest few history entries, with a link to the full History tab. */
export function RecentActivity({
  accountId,
  businessId,
  onSeeAll,
  onNoteClick,
}: {
  accountId?: number;
  businessId?: number;
  onSeeAll: () => void;
  onNoteClick?: (note: Note) => void;
}) {
  return (
    <section className='flex min-w-0 flex-col gap-1 rounded-xl border bg-white p-5 sm:p-6'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='text-base font-semibold'>Recent activity</h3>
        <Button
          variant='ghost'
          size='sm'
          className='-mr-2 cursor-pointer text-purple'
          onClick={onSeeAll}
        >
          See all <ArrowRightIcon />
        </Button>
      </div>
      <HistoryTab
        accountId={accountId}
        businessId={businessId}
        hideFilters
        hideLoadMore
        pageSize={5}
        onNoteClick={onNoteClick}
      />
    </section>
  );
}
