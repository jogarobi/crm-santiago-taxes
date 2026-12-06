import { useQuery } from '@tanstack/react-query';
import { endOfDay, endOfMonth, min, startOfDay, startOfMonth } from 'date-fns';
import type { DayStats, MonthContext } from '@/lib/types/dashboard';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  day: (from: string) => [...dashboardKeys.all, 'day', from] as const,
  overview: (from: string) => [...dashboardKeys.all, 'overview', from] as const,
};

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load dashboard');
  return res.json();
}

/** One local calendar day: tiles, agenda, visits, breakdowns. */
export function useDayStats(day: Date) {
  const from = startOfDay(day).toISOString();
  const to = endOfDay(day).toISOString();
  return useQuery({
    queryKey: dashboardKeys.day(from),
    queryFn: () =>
      get<DayStats>(
        `/api/dashboard/day?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      ),
    staleTime: 60_000,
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
