import {
  endOfDay,
  endOfMonth,
  endOfYear,
  startOfDay,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
} from 'date-fns';

export type RangePreset =
  | 'today'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'custom';

export const RANGE_PRESETS: {
  value: Exclude<RangePreset, 'custom'>;
  label: string;
}[] = [
  { value: 'today', label: 'Today' },
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'thisMonth', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'thisYear', label: 'This year' },
];

/** Local-time [from, to] for a preset, as ISO strings. */
export function presetRange(
  preset: Exclude<RangePreset, 'custom'>,
  now = new Date(),
) {
  const r = (from: Date, to: Date) => ({
    from: from.toISOString(),
    to: to.toISOString(),
  });
  switch (preset) {
    case 'today':
      return r(startOfDay(now), endOfDay(now));
    case 'last7':
      return r(startOfDay(subDays(now, 6)), endOfDay(now));
    case 'last30':
      return r(startOfDay(subDays(now, 29)), endOfDay(now));
    case 'thisMonth':
      return r(startOfMonth(now), endOfDay(now));
    case 'lastMonth':
      return r(startOfMonth(subMonths(now, 1)), endOfMonth(subMonths(now, 1)));
    case 'thisYear':
      return r(
        startOfYear(now),
        endOfDay(now > endOfYear(now) ? endOfYear(now) : now),
      );
  }
}
