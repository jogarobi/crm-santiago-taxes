import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { HistoryCategory, HistoryPage } from '@/lib/types/history';

export interface HistoryParams {
  accountId?: number;
  businessId?: number;
  taskId?: number;
  /** ISO timestamps. Together, without another scope: the office's history. */
  from?: string;
  to?: string;
  /** One category, or several (e.g. touchpoints and notes together). */
  category?: HistoryCategory | HistoryCategory[];
  /** With accountId: also entries for the client's businesses. */
  includeBusinesses?: boolean;
  limit?: number;
}

export const historyKeys = {
  all: ['history'] as const,
  lists: () => [...historyKeys.all, 'list'] as const,
  list: (params: HistoryParams) => [...historyKeys.lists(), params] as const,
  detail: (id: number) => [...historyKeys.all, 'detail', id] as const,
};

async function fetchHistory(
  params: HistoryParams,
  cursor: string | null
): Promise<HistoryPage> {
  const search = new URLSearchParams();
  if (params.accountId !== undefined)
    search.set('accountId', String(params.accountId));
  if (params.businessId !== undefined)
    search.set('businessId', String(params.businessId));
  if (params.taskId !== undefined) search.set('taskId', String(params.taskId));
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.category?.length)
    search.set(
      'category',
      Array.isArray(params.category)
        ? params.category.join(',')
        : params.category,
    );
  if (params.includeBusinesses) search.set('includeBusinesses', 'true');
  if (params.limit) search.set('limit', String(params.limit));
  if (cursor) search.set('cursor', cursor);

  const res = await fetch(`/api/history?${search.toString()}`);
  if (!res.ok) throw new Error('Failed to load history');
  return res.json();
}

/** Paged history for a client or a business, newest first. */
export function useHistory(params: HistoryParams) {
  return useInfiniteQuery({
    queryKey: historyKeys.list(params),
    queryFn: ({ pageParam }) => fetchHistory(params, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled:
      params.accountId !== undefined ||
      params.businessId !== undefined ||
      params.taskId !== undefined ||
      (!!params.from && !!params.to),
    staleTime: 30_000,
  });
}

/**
 * One history entry by id (e.g. a note or touchpoint linked from chat).
 * Null when it doesn't exist. Invalidated with the rest of history.
 */
export function useHistoryEntry(id: number | null) {
  return useQuery({
    queryKey: historyKeys.detail(id ?? 0),
    enabled: id != null,
    queryFn: async () => {
      const res = await fetch(`/api/history?id=${id}&limit=1`);
      if (!res.ok) throw new Error('Could not load this record');
      const page: HistoryPage = await res.json();
      return page.entries[0] ?? null;
    },
  });
}
