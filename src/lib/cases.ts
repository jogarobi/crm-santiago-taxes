import { differenceInCalendarDays } from 'date-fns';
import type { Case } from '@/lib/types/case';

/** A case with no stage change for this many days counts as stalled. */
export const STALLED_AFTER_DAYS = 14;

export function isOverdue(c: Case, now = new Date()): boolean {
  return !c.closedAt && !!c.dueAt && new Date(c.dueAt) < now;
}

export function isStalled(c: Case, now = new Date()): boolean {
  return (
    !c.closedAt &&
    differenceInCalendarDays(now, new Date(c.stageChangedAt)) >=
      STALLED_AFTER_DAYS
  );
}

export function daysInStage(c: Case, now = new Date()): number {
  return differenceInCalendarDays(now, new Date(c.stageChangedAt));
}
