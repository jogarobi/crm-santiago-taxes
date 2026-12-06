import { differenceInCalendarMonths, startOfMonth, subMonths } from 'date-fns';

/** The month books should be reconciled through by now: last full month. */
export function targetMonth(now = new Date()): Date {
  return startOfMonth(subMonths(now, 1));
}

/** "2027-03-01" (date column) → local Date for the 1st of that month. */
export function parseMonth(value: string): Date {
  const [y, m] = value.slice(0, 7).split('-').map(Number);
  return new Date(y, m - 1, 1);
}

/**
 * Months between the reconciled month and last full month. 0 when up to
 * date, null when never reconciled.
 */
export function monthsBehind(
  reconciledThrough: string | null,
  now = new Date(),
): number | null {
  if (!reconciledThrough) return null;
  return Math.max(
    0,
    differenceInCalendarMonths(targetMonth(now), parseMonth(reconciledThrough)),
  );
}
