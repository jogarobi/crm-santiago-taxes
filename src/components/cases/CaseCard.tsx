'use client';

import {
  AlertTriangleIcon,
  CalendarIcon,
  ListTodoIcon,
  UserIcon,
} from 'lucide-react';
import { fmtDate } from '@/lib/dates';
import { daysInStage, isOverdue, isStalled } from '@/lib/cases';
import { cn } from '@/lib/utils';
import { useStalledCaseDays } from '@/hooks/use-settings';
import type { Case } from '@/lib/types/case';

/** Compact case summary: service, stage, owner, next step, due date, flags. */
export function CaseCard({
  c,
  onClick,
  showParty,
}: {
  c: Case;
  onClick?: () => void;
  /** Show the client or business name (for lists across clients). */
  showParty?: boolean;
}) {
  const overdue = isOverdue(c);
  const stalledDays = useStalledCaseDays();
  const stalled = isStalled(c, stalledDays);

  return (
    <button
      type='button'
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-2 rounded-lg border bg-white p-4 text-left transition-colors hover:border-purple/50',
        (overdue || stalled) && 'border-red-200',
        c.closedAt && 'opacity-70',
      )}
    >
      <div className='flex items-center gap-2'>
        <span className='font-semibold text-purple'>
          {c.serviceName ?? 'Service'}
        </span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs',
            c.closedAt
              ? 'bg-green-50 text-green-700'
              : 'bg-neutral-100 text-neutral-700',
          )}
        >
          {c.stageName}
        </span>
        {overdue && (
          <span className='flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700'>
            <AlertTriangleIcon size={12} /> Overdue
          </span>
        )}
        {!overdue && stalled && (
          <span
            className='flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700'
            title={`No stage change in ${daysInStage(c)} days`}
          >
            <AlertTriangleIcon size={12} /> Stalled {daysInStage(c)}d
          </span>
        )}
      </div>

      {showParty && (c.accountName || c.businessName) && (
        <p className='text-sm text-neutral-700'>
          {c.businessName ?? c.accountName}
        </p>
      )}

      <p className='text-sm text-neutral-800'>
        {c.nextStep ? (
          <>
            <span className='text-neutral-500'>Next: </span>
            {c.nextStep}
          </>
        ) : (
          <span className='text-neutral-400'>No next step set</span>
        )}
      </p>

      <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500'>
        <span className='flex items-center gap-1'>
          <UserIcon size={12} /> {c.staffName ?? 'Unassigned'}
        </span>
        {c.dueAt && (
          <span
            className={cn(
              'flex items-center gap-1',
              overdue && 'font-medium text-red-700',
            )}
          >
            <CalendarIcon size={12} /> Due {fmtDate(c.dueAt)}
          </span>
        )}
        {c.openTasks > 0 && (
          <span className='flex items-center gap-1'>
            <ListTodoIcon size={12} /> {c.openTasks} open task
            {c.openTasks === 1 ? '' : 's'}
          </span>
        )}
        {c.closedAt && <span>Closed {fmtDate(c.closedAt)}</span>}
      </div>
    </button>
  );
}
