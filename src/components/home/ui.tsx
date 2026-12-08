'use client';

import { cn } from '@/lib/utils';

/** Soft card used across the home screen. */
export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs',
        className,
      )}
    >
      {children}
    </div>
  );
}

const TONES = {
  purple: 'bg-purple/10 text-purple',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  blue: 'bg-sky-50 text-sky-600',
  rose: 'bg-rose-50 text-rose-600',
  neutral: 'bg-neutral-100 text-neutral-400',
} as const;
export type Tone = keyof typeof TONES;

/** Round tinted icon badge. */
export function IconBadge({
  tone = 'purple',
  size = 'md',
  children,
}: {
  tone?: Tone;
  size?: 'sm' | 'md';
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        size === 'md' ? 'size-9' : 'size-7',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

const PILL = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  gray: 'bg-neutral-100 text-neutral-600 ring-neutral-500/10',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/15',
  purple: 'bg-purple/10 text-purple ring-purple/20',
} as const;

export function Pill({
  tone = 'gray',
  children,
  className,
}: {
  tone?: keyof typeof PILL;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        PILL[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ServiceDot({ color }: { color: string }) {
  return (
    <span
      className='size-2 shrink-0 rounded-full'
      style={{ backgroundColor: color }}
    />
  );
}

export function money(cents: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}
