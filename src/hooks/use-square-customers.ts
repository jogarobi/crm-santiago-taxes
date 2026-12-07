import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { accountKeys } from '@/hooks/use-accounts';
import { accountSummaryKeys } from '@/hooks/use-account-summary';
import { appointmentKeys } from '@/hooks/use-appointments';
import { historyKeys } from '@/hooks/use-history';
import { paymentKeys } from '@/hooks/use-payments';
import { businessKeys } from '@/hooks/use-businesses';

async function send<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'Square request failed');
  return data as T;
}

/** Everything that shows a client's Square link or Square data. */
function invalidateSquareViews(queryClient: QueryClient, accountId: number) {
  queryClient.invalidateQueries({ queryKey: accountKeys.all });
  queryClient.invalidateQueries({
    queryKey: accountSummaryKeys.detail(accountId),
  });
  queryClient.invalidateQueries({ queryKey: paymentKeys.all });
  queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
  queryClient.invalidateQueries({ queryKey: historyKeys.all });
}

/** Reuses, links or creates the client's Square customer. */
export function useEnsureSquareCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: number) =>
      send<{ squareId: string; created: boolean }>(
        `/api/accounts/${accountId}/square`,
        { method: 'POST' },
      ),
    onSuccess: (_, accountId) => invalidateSquareViews(queryClient, accountId),
  });
}

/** Links a client to an existing Square customer. */
export function useLinkSquareCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      accountId,
      squareCustomerId,
    }: {
      accountId: number;
      squareCustomerId: string;
    }) =>
      send<{ appointmentsLinked: number }>(
        `/api/accounts/${accountId}/square/link`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ squareCustomerId }),
        },
      ),
    onSuccess: (_, { accountId }) =>
      invalidateSquareViews(queryClient, accountId),
  });
}

/** Removes a client's Square link. */
export function useUnlinkSquareCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: number) =>
      send<{ success: true }>(`/api/accounts/${accountId}/square/link`, {
        method: 'DELETE',
      }),
    onSuccess: (_, accountId) => invalidateSquareViews(queryClient, accountId),
  });
}

/** Links a business to a Square customer. */
export function useLinkBusinessSquare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      businessId,
      squareCustomerId,
    }: {
      businessId: number;
      squareCustomerId: string;
    }) =>
      send<{ success: true }>(`/api/businesses/${businessId}/square/link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ squareCustomerId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      queryClient.invalidateQueries({ queryKey: businessKeys.all });
      queryClient.invalidateQueries({ queryKey: historyKeys.all });
    },
  });
}

/** Removes a business's Square link. */
export function useUnlinkBusinessSquare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (businessId: number) =>
      send<{ success: true }>(`/api/businesses/${businessId}/square/link`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.all });
      queryClient.invalidateQueries({ queryKey: businessKeys.all });
      queryClient.invalidateQueries({ queryKey: historyKeys.all });
    },
  });
}
