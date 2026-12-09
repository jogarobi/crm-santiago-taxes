'use client';

import { useState } from 'react';
import {
  endOfDay,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from 'date-fns';
import {
  CalendarDaysIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
} from 'lucide-react';
import type { DateRange as DayRange } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

type Preset = 'today' | 'week' | 'month' | 'year';

/** A date filter: a preset up to now, or a custom range. ISO timestamps. */
export type DateFilterValue = {
  preset: Preset | 'custom';
  from: string;
  to: string;
};

const PRESETS: { value: Preset; label: string; start: (d: Date) => Date }[] = [
  { value: 'today', label: 'Today', start: startOfDay },
  { value: 'week', label: 'This week', start: (d) => startOfWeek(d) },
  { value: 'month', label: 'This month', start: startOfMonth },
  { value: 'year', label: 'This year', start: startOfYear },
];

function presetValue(preset: Preset): DateFilterValue {
  const now = new Date();
  const p = PRESETS.find((x) => x.value === preset)!;
  return {
    preset,
    from: p.start(now).toISOString(),
    to: endOfDay(now).toISOString(),
  };
}

/**
 * One compact button for filtering by date: Any time, Today, This week,
 * This month, This year or a custom range. `null` means any time.
 */
export function DateRangeMenu({
  value,
  onChange,
}: {
  value: DateFilterValue | null;
  onChange: (v: DateFilterValue | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<DayRange | undefined>();

  const label = !value
    ? 'Any time'
    : value.preset === 'custom'
      ? `${format(new Date(value.from), 'MMM d')} – ${format(new Date(value.to), 'MMM d, yyyy')}`
      : PRESETS.find((p) => p.value === value.preset)!.label;

  const pick = (v: DateFilterValue | null) => {
    onChange(v);
    setOpen(false);
  };

  const options: { key: string; label: string; active: boolean; onClick: () => void }[] = [
    { key: 'any', label: 'Any time', active: !value, onClick: () => pick(null) },
    ...PRESETS.map((p) => ({
      key: p.value,
      label: p.label,
      active: value?.preset === p.value,
      onClick: () => pick(presetValue(p.value)),
    })),
    {
      key: 'custom',
      label: 'Custom range…',
      active: value?.preset === 'custom',
      onClick: () => setPicking(true),
    },
  ];

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setPicking(false);
          setDraft(
            value?.preset === 'custom'
              ? { from: new Date(value.from), to: new Date(value.to) }
              : undefined,
          );
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          className={cn(
            'h-9 bg-white font-normal',
            value && 'border-purple text-purple',
          )}
        >
          <CalendarDaysIcon
            className={value ? 'text-purple' : 'text-neutral-500'}
          />
          {label}
          <ChevronDownIcon className='opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-auto p-1'>
        {picking ? (
          <div className='flex flex-col'>
            <button
              type='button'
              onClick={() => setPicking(false)}
              className='flex w-fit cursor-pointer items-center gap-1 rounded-md px-2 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100'
            >
              <ChevronLeftIcon className='size-4' /> Back
            </button>
            <Calendar
              mode='range'
              selected={draft}
              defaultMonth={draft?.from}
              disabled={{ after: new Date() }}
              onSelect={(r) => {
                setDraft(r);
                if (r?.from && r?.to) {
                  pick({
                    preset: 'custom',
                    from: startOfDay(r.from).toISOString(),
                    to: endOfDay(r.to).toISOString(),
                  });
                }
              }}
            />
          </div>
        ) : (
          <ul className='flex w-44 flex-col'>
            {options.map((o) => (
              <li key={o.key}>
                <button
                  type='button'
                  onClick={o.onClick}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-neutral-100',
                    o.active && 'font-medium text-purple',
                  )}
                >
                  {o.label}
                  {o.active && <CheckIcon className='size-4' />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
