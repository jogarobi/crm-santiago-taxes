'use client';

import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, IconBadge, type Tone } from '@/components/home/ui';
import { cn } from '@/lib/utils';

/** Single-series charts use one validated hue (dataviz validator: all pass). */
export const SERIES = '#5b4bc4';
export const GRID = '#ececec';
export const AXIS = { fontSize: 12, fill: '#737373' };

export function Tile({
  icon,
  tone,
  label,
  value,
  sub,
  loading,
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  loading: boolean;
}) {
  return (
    <Card className='flex flex-col gap-2'>
      <div className='flex items-center gap-2'>
        <IconBadge tone={tone} size='sm'>
          {icon}
        </IconBadge>
        <span className='text-sm text-neutral-600'>{label}</span>
      </div>
      {loading ? (
        <Skeleton className='h-7 w-24' />
      ) : (
        <p className='text-2xl leading-none font-semibold tracking-tight'>
          {value}
        </p>
      )}
      <p className='min-h-4 text-xs text-neutral-500'>{loading ? '' : sub}</p>
    </Card>
  );
}

export function ChartCard({
  title,
  subtitle,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Table view of the same data (accessibility and exact values). */
  table?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card className='flex flex-col gap-4'>
      <div className='flex items-start justify-between gap-3'>
        <div>
          <h3 className='font-semibold text-neutral-900'>{title}</h3>
          {subtitle && <p className='text-xs text-neutral-500'>{subtitle}</p>}
        </div>
        {table && (
          <div className='flex rounded-lg border p-0.5 text-xs'>
            {(['chart', 'table'] as const).map((v) => (
              <button
                key={v}
                type='button'
                onClick={() => setView(v)}
                className={cn(
                  'cursor-pointer rounded-md px-2 py-0.5 capitalize',
                  view === v
                    ? 'bg-neutral-100 font-medium text-neutral-900'
                    : 'text-neutral-500',
                )}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>
      {view === 'table' && table ? table : children}
    </Card>
  );
}
