import { differenceInCalendarDays } from 'date-fns';
import type { Case } from '@/lib/types/case';

/** Default for the stalledCaseDays setting (Settings → Stalled cases). */
export const STALLED_AFTER_DAYS = 14;

export function isOverdue(c: Case, now = new Date()): boolean {
  return !c.closedAt && !!c.dueAt && new Date(c.dueAt) < now;
}

export function isStalled(
  c: Case,
  afterDays = STALLED_AFTER_DAYS,
  now = new Date(),
): boolean {
  return (
    !c.closedAt &&
    differenceInCalendarDays(now, new Date(c.stageChangedAt)) >= afterDays
  );
}

export function daysInStage(c: Case, now = new Date()): number {
  return differenceInCalendarDays(now, new Date(c.stageChangedAt));
}
