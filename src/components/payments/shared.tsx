'use client';

import { StatusBadge } from '@/components/StatusBadge';

/** Validated categorical order (dataviz validator: all checks pass, light). */
export const CATEGORICAL = [
  '#5b4bc4',
  '#1f9d74',
  '#e0663a',
  '#3b8fe0',
  '#d6487e',
];
export const OTHER_COLOR = '#9ca3af';

/** Stable color per method: by position in the range's full method list. */
export function methodColor(method: string, allMethods: string[]): string {
  const i = allMethods.indexOf(method);
  return i >= 0 && i < CATEGORICAL.length ? CATEGORICAL[i] : OTHER_COLOR;
}

export function statusPill(status: string, refundCents = 0) {
  return (
    <StatusBadge kind='payment' status={status} refunded={refundCents > 0} />
  );
}
