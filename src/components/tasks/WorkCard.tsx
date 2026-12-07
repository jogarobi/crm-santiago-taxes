'use client';

import { differenceInCalendarDays } from 'date-fns';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  ListChecksIcon,
} from 'lucide-react';
import { fmtDate } from '@/lib/dates';
import { daysInStage, isOverdue, isStalled } from '@/lib/work';
import { cn } from '@/lib/utils';
import { useStalledCaseDays } from '@/hooks/use-settings';
import { useServiceColor } from '@/hooks/use-service-colors';
import { useServiceStages } from '@/hooks/use-service-stages';
import { StatusBadge } from '@/components/StatusBadge';
import type { Task } from '@/lib/types/task';

/** Progress bar across the service's stages, with stage names under it. */
function StageBar({ item, color }: { item: Task; color: string }) {
  const { data: stages = [] } = useServiceStages(item.serviceId ?? null);
  if (stages.length < 2) return null;
  const current = stages.findIndex((s) => s.id === item.stageId);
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

function ago(iso: string): string {
  const days = differenceInCalendarDays(new Date(), new Date(iso));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/**
 * A work item: title, assignee, age, status and next step, with Overdue /
 * Stalled flags and sub-item progress. Service items also show their stage
 * progress.
 */
export function WorkCard({
  item,
  onClick,
  showParty,
}: {
  item: Task;
  onClick?: () => void;
  /** Show the client or business name (for lists across clients). */
  showParty?: boolean;
}) {
  const stalledDays = useStalledCaseDays();
  const done = item.status === 'done';
  const overdue = isOverdue(item);
  const stalled = isStalled(item, stalledDays);
  const colorFor = useServiceColor();
  const color = item.serviceId ? colorFor(item.serviceName ?? null) : '#a3a3a3';
  const party = item.businessName ?? item.accountName;

  return (
    <button
      type='button'
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-3 rounded-xl border bg-white p-5 text-left transition-colors hover:border-brand/40 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
        (overdue || stalled) && 'border-rose-200',
        done && 'opacity-75',
      )}
    >
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          <p className='flex items-center gap-2 font-semibold text-neutral-900'>
            <span
              className='size-2.5 shrink-0 rounded-full'
              style={{ backgroundColor: color }}
            />
            <span className='truncate'>{item.title}</span>
          </p>
          <p className='mt-0.5 truncate text-sm text-neutral-500'>
            {showParty && party && (
              <span className='text-neutral-700'>{party} · </span>
            )}
            {item.assigneeName
              ? `Assigned to ${item.assigneeName.split(' ')[0]}`
              : 'Unassigned'}
            {' · '}
            {done && item.completedAt
              ? `finished ${fmtDate(item.completedAt)}`
              : `opened ${ago(item.createdAt)}`}
            {!done && item.waitingOn && ` · waiting on ${item.waitingOn}`}
          </p>
        </div>
        {item.serviceId ? (
          <StatusBadge
            kind='case'
            stage={item.stageName ?? null}
            closed={done}
          />
        ) : (
          <StatusBadge kind='task' status={item.status} />
        )}
      </div>

      <StageBar item={item} color={color} />

      {item.details && !done && (
        <p className='flex items-start gap-2 rounded-xl bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-800'>
          <ArrowRightIcon
            size={15}
            className='mt-0.5 shrink-0 text-neutral-500'
          />
          <span className='line-clamp-2'>{item.details}</span>
        </p>
      )}

      {!done && (overdue || stalled || item.dueAt || item.subitems) && (
        <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500'>
          {overdue && (
            <span className='flex items-center gap-1 font-medium text-rose-600'>
              <AlertTriangleIcon size={12} /> Overdue
            </span>
          )}
          {!overdue && stalled && (
            <span
              className='flex items-center gap-1 font-medium text-rose-600'
              title={`No stage change in ${daysInStage(item)} days`}
            >
              <AlertTriangleIcon size={12} /> Stalled {daysInStage(item)}d
            </span>
          )}
          {item.dueAt && (
            <span
              className={cn(
                'flex items-center gap-1',
                overdue && 'text-rose-600',
              )}
            >
              <CalendarIcon size={12} /> Due {fmtDate(item.dueAt)}
            </span>
          )}
          {item.subitems && (
            <span className='flex items-center gap-1'>
              <ListChecksIcon size={12} /> {item.subitems.done}/
              {item.subitems.total} sub-items
            </span>
          )}
        </div>
      )}
    </button>
  );
}
