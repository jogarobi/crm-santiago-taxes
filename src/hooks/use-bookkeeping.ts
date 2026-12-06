import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookkeepingRow } from '@/lib/types/bookkeeping';

export const bookkeepingKeys = {
  all: ['bookkeeping'] as const,
};

export function useBookkeepingBoard() {
  return useQuery({
    queryKey: bookkeepingKeys.all,
    queryFn: async (): Promise<BookkeepingRow[]> => {
      const res = await fetch('/api/bookkeeping');
      if (!res.ok) throw new Error('Failed to load bookkeeping board');
      return (await res.json()).rows;
    },
  });
}

/** month: 'YYYY-MM', or null to clear. */
export function useSetReconciledThrough() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      businessId,
      month,
    }: {
      businessId: number;
      month: string | null;
    }) => {
      const res = await fetch(`/api/businesses/${businessId}/reconciled`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to update');
      return body;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: bookkeepingKeys.all }),
  });
}
