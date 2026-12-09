'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { ServiceBadge } from '@/components/ServiceBadge';
import { fmtDateTime } from '@/lib/dates';
import type { HistoryEntry } from '@/lib/types/history';

/** Read-only view of a logged touchpoint (call, walk-in, email...). */
export function TouchpointDetailDialog({
  entry,
  onClose,
}: {
  entry: HistoryEntry | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-w-2xl'>
        {entry && (
          <>
            <DialogHeader>
              <DialogTitle className='text-xl'>
                {entry.typeName ?? 'Touchpoint'}
              </DialogTitle>
            </DialogHeader>
            <div className='mt-2 flex flex-col gap-4'>
              <p className='text-[15px] leading-relaxed whitespace-pre-wrap text-neutral-800'>
                {entry.title}
              </p>
              {entry.body && (
                <p className='border-l-2 border-neutral-200 pl-2 text-sm whitespace-pre-wrap text-neutral-700'>
                  {entry.body}
                </p>
              )}
              <div className='mt-3 flex flex-col gap-2 border-t pt-6 text-sm text-neutral-500'>
                <p>Logged by: {entry.staffName ?? 'System'}</p>
                <p>Logged on: {fmtDateTime(entry.occurredAt)}</p>
                {entry.partyName && <p>For: {entry.partyName}</p>}
                {entry.serviceName && (
                  <p className='flex items-center gap-1.5'>
                    Service:{' '}
                    <ServiceBadge name={entry.serviceName} variant='dot' />
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
