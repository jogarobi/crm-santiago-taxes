import { useQuery } from '@tanstack/react-query';
import type { AccountSummary } from '@/lib/types/account-summary';

export const accountSummaryKeys = {
  all: ['account-summary'] as const,
  detail: (accountId: number) => [...accountSummaryKeys.all, accountId] as const,
};

async function fetchAccountSummary(accountId: number): Promise<AccountSummary> {
  const res = await fetch(`/api/accounts/${accountId}/summary`);
  if (!res.ok) throw new Error('Failed to load account summary');
  return res.json();
}

/** Summary header data for a client: open work, next appointment, last payment. */
export function useAccountSummary(accountId: number) {
  return useQuery({
    queryKey: accountSummaryKeys.detail(accountId),
    queryFn: () => fetchAccountSummary(accountId),
    enabled: !!accountId,
    staleTime: 60_000,
  });
}
