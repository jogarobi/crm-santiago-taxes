'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  ListTodoIcon,
} from 'lucide-react';
import { fmtDate } from '@/lib/dates';
import { daysInStage, isOverdue, isStalled } from '@/lib/cases';
import { serviceColor } from '@/lib/service-colors';
import { cn } from '@/lib/utils';
import { useStalledCaseDays } from '@/hooks/use-settings';
import { Pill } from '@/components/home/ui';
import type { Case } from '@/lib/types/case';

function StageBar({ c, color }: { c: Case; color: string }) {
  const stages = c.stages ?? [];
  if (stages.length < 2) return null;
  const current = stages.findIndex((s) => s.id === c.stageId);
  return (
    <div className='flex flex-col gap-1.5'>
      <div className='flex gap-1'>
        {stages.map((s, i) => (
          <span
            key={s.id}
            className='h-1.5 flex-1 rounded-full bg-neutral-200'
            style={i <= current ? { backgroundColor: color } : undefined}
          />
        ))}
      </div>
      <div className='flex gap-1 text-[11px] text-neutral-500'>
        {stages.map((s, i) => (
          <span
            key={s.id}
            className={cn(
              'flex-1 truncate',
              i === stages.length - 1 && 'text-right',
              i > 0 && i < stages.length - 1 && 'text-center',
              i === current && 'font-semibold text-neutral-800',
            )}
            title={s.name}
          >
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Case summary: service, stage, owner, age, stage progress and next step,
 * with Overdue / Stalled flags.
 */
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
  const stalledDays = useStalledCaseDays();
  const overdue = isOverdue(c);
  const stalled = isStalled(c, stalledDays);
  const color = serviceColor(c.serviceName);
  const waiting = /wait|doc|pend/i.test(c.stageName ?? '');

  return (
    <button
      type='button'
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-3 rounded-2xl border border-neutral-200/80 bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-px hover:shadow-sm',
        (overdue || stalled) && 'border-rose-200',
        c.closedAt && 'opacity-75',
      )}
    >
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          <p className='flex items-center gap-2 font-semibold text-neutral-900'>
            <span
              className='size-2.5 shrink-0 rounded-full'
              style={{ backgroundColor: color }}
            />
            <span className='truncate'>{c.serviceName ?? 'Service'}</span>
          </p>
          <p className='mt-0.5 truncate text-sm text-neutral-500'>
            {showParty && (c.businessName ?? c.accountName) && (
              <span className='text-neutral-700'>
                {c.businessName ?? c.accountName} ·{' '}
              </span>
            )}
            Owner: {c.staffName?.split(' ')[0] ?? 'unassigned'}
            {' · '}
            {c.closedAt
              ? `closed ${fmtDate(c.closedAt)}`
              : `opened ${formatDistanceToNowStrict(new Date(c.openedAt), { addSuffix: true })}`}
          </p>
        </div>
        <Pill tone={c.closedAt ? 'green' : waiting ? 'amber' : 'purple'}>
          {c.closedAt ? 'Done' : c.stageName}
        </Pill>
      </div>

      <StageBar c={c} color={color} />

      {c.nextStep && !c.closedAt && (
        <p className='flex items-start gap-2 rounded-xl bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-800'>
          <ArrowRightIcon
            size={15}
            className='mt-0.5 shrink-0 text-neutral-500'
          />
          <span>
            <span className='text-neutral-500'>Next step: </span>
            {c.nextStep}
          </span>
        </p>
      )}

      {(overdue || stalled || c.dueAt || c.openTasks > 0) && !c.closedAt && (
        <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500'>
          {overdue && (
            <span className='flex items-center gap-1 font-medium text-rose-600'>
              <AlertTriangleIcon size={12} /> Overdue
            </span>
          )}
          {!overdue && stalled && (
            <span
              className='flex items-center gap-1 font-medium text-rose-600'
              title={`No stage change in ${daysInStage(c)} days`}
            >
              <AlertTriangleIcon size={12} /> Stalled {daysInStage(c)}d
            </span>
          )}
          {c.dueAt && (
            <span
              className={cn(
                'flex items-center gap-1',
                overdue && 'text-rose-600',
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
        </div>
      )}
    </button>
  );
}
