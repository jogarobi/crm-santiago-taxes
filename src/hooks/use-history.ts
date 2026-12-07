import { useInfiniteQuery } from '@tanstack/react-query';
import type { HistoryCategory, HistoryPage } from '@/lib/types/history';

export interface HistoryParams {
  accountId?: number;
  businessId?: number;
  caseId?: number;
  taskId?: number;
  /** ISO timestamps. Together, without another scope: the office's history. */
  from?: string;
  to?: string;
  category?: HistoryCategory;
  limit?: number;
}

export const historyKeys = {
  all: ['history'] as const,
  lists: () => [...historyKeys.all, 'list'] as const,
  list: (params: HistoryParams) => [...historyKeys.lists(), params] as const,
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
  if (params.caseId !== undefined) search.set('caseId', String(params.caseId));
  if (params.taskId !== undefined) search.set('taskId', String(params.taskId));
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.category) search.set('category', params.category);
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
      params.caseId !== undefined ||
      params.taskId !== undefined ||
      (!!params.from && !!params.to),
    staleTime: 30_000,
  });
}
