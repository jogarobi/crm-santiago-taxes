import { useQuery } from '@tanstack/react-query';
import { endOfDay, startOfDay, startOfMonth } from 'date-fns';
import type { DashboardOverview, DayStats } from '@/lib/types/dashboard';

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

/** Month-level cards for today. */
export function useDashboardOverview() {
  const now = new Date();
  const dayFrom = startOfDay(now).toISOString();
  const params = new URLSearchParams({
    dayFrom,
    dayTo: endOfDay(now).toISOString(),
    monthFrom: startOfMonth(now).toISOString(),
  });
  return useQuery({
    queryKey: dashboardKeys.overview(dayFrom),
    queryFn: () => get<DashboardOverview>(`/api/dashboard/overview?${params}`),
    staleTime: 60_000,
  });
}
