'use client';

import { cn } from '@/lib/utils';

/**
 * A row of mutually exclusive options in one bordered pill, the selected one
 * filled with the brand color. Same look as the profile and report tabs; use
 * it for view switches and filters that change what a list shows.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  /** null when none is selected (e.g. another control has taken over). */
  value: T | null;
  onChange: (value: T) => void;
  options: readonly { value: T; label: React.ReactNode }[];
  /** Accessible name for the group. */
  label: string;
  className?: string;
}) {
  return (
    <div
      role='radiogroup'
      aria-label={label}
      className={cn(
        'flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border bg-white p-[3px]',
        className,
      )}
    >
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type='button'
            role='radio'
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-7 shrink-0 cursor-pointer rounded-lg px-3 text-sm whitespace-nowrap transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
              active
                ? 'bg-purple font-semibold text-white'
                : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
