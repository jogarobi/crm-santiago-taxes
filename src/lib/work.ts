import { differenceInCalendarDays } from 'date-fns';
import type { Task } from '@/lib/types/task';

/** Default for the stalledCaseDays setting (Settings → Stalled work). */
export const STALLED_AFTER_DAYS = 14;

/** Open and past its due date. */
export function isOverdue(t: Task, now = new Date()): boolean {
  return t.status !== 'done' && !!t.dueAt && new Date(t.dueAt) < now;
}

/** Days since the work item last changed stage. */
export function daysInStage(t: Task, now = new Date()): number {
  return t.stageChangedAt
    ? differenceInCalendarDays(now, new Date(t.stageChangedAt))
    : 0;
}

/** An open service item that hasn't changed stage for `afterDays`. */
export function isStalled(
  t: Task,
  afterDays = STALLED_AFTER_DAYS,
  now = new Date(),
): boolean {
  return (
    !!t.serviceId &&
    t.status !== 'done' &&
    !!t.stageChangedAt &&
    daysInStage(t, now) >= afterDays
  );
}
