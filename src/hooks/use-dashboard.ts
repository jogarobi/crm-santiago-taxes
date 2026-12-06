import { useQuery } from '@tanstack/react-query';
import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  endOfYear,
  min,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from 'date-fns';
import type {
  DayStats,
  MonthContext,
  PeriodCollected,
} from '@/lib/types/dashboard';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  day: (from: string, to: string) =>
    [...dashboardKeys.all, 'day', from, to] as const,
  collected: (from: string, to: string) =>
    [...dashboardKeys.all, 'collected', from, to] as const,
  overview: (from: string) => [...dashboardKeys.all, 'overview', from] as const,
};

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load dashboard');
  return res.json();
}

export type Period = 'day' | 'week' | 'month' | 'year';

/** The local period containing `day`. */
export function periodRange(day: Date, period: Period) {
  switch (period) {
    case 'week':
      return { start: startOfWeek(day), end: endOfWeek(day) };
    case 'month':
      return { start: startOfMonth(day), end: endOfMonth(day) };
    case 'year':
      return { start: startOfYear(day), end: endOfYear(day) };
    default:
      return { start: startOfDay(day), end: endOfDay(day) };
  }
}

/** One local day, week, month or year: tiles, agenda, visits, breakdowns. */
export function useDayStats(day: Date, period: Period = 'day') {
  const { start, end } = periodRange(day, period);
  const from = start.toISOString();
  const to = end.toISOString();
  return useQuery({
    queryKey: dashboardKeys.day(from, to),
    queryFn: () =>
      get<DayStats>(
        `/api/dashboard/day?${new URLSearchParams({ from, to, payments: '0' })}`,
      ),
    staleTime: 60_000,
  });
}

/** Square collected total for the same period (slow for long periods). */
export function usePeriodCollected(day: Date, period: Period = 'day') {
  const { start, end } = periodRange(day, period);
  const from = start.toISOString();
  const to = end.toISOString();
  return useQuery({
    queryKey: dashboardKeys.collected(from, to),
    queryFn: () =>
      get<PeriodCollected>(
        `/api/dashboard/day?${new URLSearchParams({ from, to, only: 'collected' })}`,
      ),
    staleTime: 5 * 60_000,
  });
}

/** Month-to-date context for the month of `day` (up to now). */
export function useMonthContext(day: Date) {
  const monthFrom = startOfMonth(day).toISOString();
  const monthTo = min([endOfMonth(day), new Date()]).toISOString();
  return useQuery({
    queryKey: dashboardKeys.overview(monthFrom),
    queryFn: () =>
      get<MonthContext>(
        `/api/dashboard/overview?${new URLSearchParams({ monthFrom, monthTo })}`,
      ),
    staleTime: 60_000,
  });
}
