'use client';

import { useState } from 'react';
import { endOfDay, format, startOfDay } from 'date-fns';
import { CalendarDaysIcon } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import {
  RANGE_PRESETS,
  presetRange,
  type RangePreset,
} from '@/lib/date-ranges';

export type RangeValue = { preset: RangePreset; from: string; to: string };

export function rangeFromPreset(
  preset: Exclude<RangePreset, 'custom'>,
): RangeValue {
  return { preset, ...presetRange(preset) };
}

/** Preset pills plus a custom range calendar, in one row. */
export function RangePicker({
  value,
  onChange,
}: {
  value: RangeValue;
  onChange: (v: RangeValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();
  const custom = value.preset === 'custom';

  return (
    <div className='flex flex-wrap items-center gap-1.5'>
      {RANGE_PRESETS.map((p) => (
        <button
          key={p.value}
          type='button'
          onClick={() => onChange(rangeFromPreset(p.value))}
          className={cn(
            'cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors',
            value.preset === p.value
              ? 'border-purple bg-purple text-white'
              : 'border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900',
          )}
        >
          {p.label}
        </button>
      ))}
      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o)
            setDraft({ from: new Date(value.from), to: new Date(value.to) });
        }}
      >
        <PopoverTrigger asChild>
          <button
            type='button'
            className={cn(
              'flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors',
              custom
                ? 'border-purple bg-purple text-white'
                : 'border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900',
            )}
          >
            <CalendarDaysIcon className='size-3.5' />
            {custom
              ? `${format(new Date(value.from), 'MMM d')} – ${format(new Date(value.to), 'MMM d, yyyy')}`
              : 'Custom'}
          </button>
        </PopoverTrigger>
        <PopoverContent className='w-auto p-0' align='start'>
          <Calendar
            mode='range'
            numberOfMonths={2}
            selected={draft}
            defaultMonth={draft?.from}
            disabled={{ after: new Date() }}
            onSelect={(r) => {
              setDraft(r);
              if (r?.from && r?.to) {
                onChange({
                  preset: 'custom',
                  from: startOfDay(r.from).toISOString(),
                  to: endOfDay(r.to).toISOString(),
                });
                setOpen(false);
              }
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
