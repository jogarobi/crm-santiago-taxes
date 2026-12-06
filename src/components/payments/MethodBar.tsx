'use client';

import { money } from '@/components/home/ui';
import { methodColor } from '@/components/payments/shared';

/**
 * Share of collected money by payment method: one segmented bar (2px gaps)
 * plus a legend with amounts, so identity never relies on color alone.
 */
export function MethodBar({
  items,
  allMethods,
  currency,
}: {
  items: { method: string; cents: number; count: number }[];
  allMethods: string[];
  currency: string;
}) {
  const total = items.reduce((s, i) => s + Math.max(i.cents, 0), 0);
  if (total <= 0) return null;
  return (
    <div className='flex flex-col gap-2'>
      <div className='flex h-2.5 gap-0.5 overflow-hidden rounded-full'>
        {items.map((i) =>
          i.cents > 0 ? (
            <span
              key={i.method}
              title={`${i.method}: ${money(i.cents, currency)}`}
              style={{
                width: `${(i.cents / total) * 100}%`,
                backgroundColor: methodColor(i.method, allMethods),
              }}
            />
          ) : null,
        )}
      </div>
      <div className='flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600'>
        {items.map((i) => (
          <span key={i.method} className='flex items-center gap-1.5'>
            <span
              className='size-2 rounded-full'
              style={{ backgroundColor: methodColor(i.method, allMethods) }}
            />
            {i.method}
            <span className='font-medium text-neutral-900'>
              {money(i.cents, currency)}
            </span>
            <span className='text-neutral-400'>
              {Math.round((Math.max(i.cents, 0) / total) * 100)}%
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
