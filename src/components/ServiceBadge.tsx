'use client';

import { useServiceColor } from '@/hooks/use-service-colors';
import { cn } from '@/lib/utils';

/**
 * A service name with its color: a soft tinted pill (default) or just a dot
 * and text (variant="dot", for tables and dense rows).
 */
export function ServiceBadge({
  name,
  variant = 'pill',
  className,
}: {
  name: string | null | undefined;
  variant?: 'pill' | 'dot';
  className?: string;
}) {
  const colorFor = useServiceColor();
  if (!name) return null;
  const color = colorFor(name);

  if (variant === 'dot') {
    return (
      <span
        className={cn('inline-flex min-w-0 items-center gap-1.5', className)}
      >
        <span
          className='size-2 shrink-0 rounded-full'
          style={{ backgroundColor: color }}
        />
        <span className='truncate'>{name}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium text-neutral-800',
        className,
      )}
      // 8-digit hex: the service color at ~12% for the fill, ~30% for the ring.
      style={{
        backgroundColor: `${color}1f`,
        boxShadow: `inset 0 0 0 1px ${color}4d`,
      }}
    >
      <span
        className='size-1.5 shrink-0 rounded-full'
        style={{ backgroundColor: color }}
      />
      <span className='truncate'>{name}</span>
    </span>
  );
}
