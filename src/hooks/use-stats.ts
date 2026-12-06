import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ActivityStats } from '@/lib/types/activity-stats';

export const statsKeys = {
  all: ['stats'] as const,
  range: (from: string, to: string) => [...statsKeys.all, from, to] as const,
};

/** Activity report for a date range. */
export function useActivityStats(from: string, to: string) {
  return useQuery({
    queryKey: statsKeys.range(from, to),
    queryFn: async (): Promise<ActivityStats> => {
      const res = await fetch(
        `/api/stats?${new URLSearchParams({ from, to })}`,
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to load activity');
      return body;
    },
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export const statsCsvUrl = (
  list: 'newClients' | 'businessesDue',
  from: string,
  to: string,
) => `/api/stats?${new URLSearchParams({ from, to, format: 'csv', list })}`;
