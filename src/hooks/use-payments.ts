import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type {
  FetchPaymentsParams,
  PaymentDetail,
  PaymentsResponse,
} from '@/lib/types/payment';
import type { SalesReport } from '@/lib/types/sales';

export const paymentKeys = {
  all: ['payments'] as const,
  list: (params: FetchPaymentsParams) =>
    [...paymentKeys.all, 'list', params] as const,
  detail: (id: string) => [...paymentKeys.all, 'detail', id] as const,
  sales: (from: string, to: string) =>
    [...paymentKeys.all, 'sales', from, to] as const,
};

function query(params: Record<string, string | number | undefined>): string {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') s.set(k, String(v));
  }
  return s.toString();
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Request failed');
  return body as T;
}

/** Filtered Square payments with a summary of the filtered set. */
export function usePayments(params: FetchPaymentsParams) {
  return useQuery({
    queryKey: paymentKeys.list(params),
    queryFn: () =>
      get<PaymentsResponse>(`/api/payments?${query({ ...params })}`),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function usePayment(id: string | null) {
  return useQuery({
    queryKey: paymentKeys.detail(id ?? ''),
    queryFn: () =>
      get<PaymentDetail>(`/api/payments/${encodeURIComponent(id!)}`),
    enabled: !!id,
    staleTime: 5 * 60_000,
  });
}

/** Square sales report for a range, bucketed by the browser's time zone. */
export function useSalesReport(from: string, to: string) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return useQuery({
    queryKey: paymentKeys.sales(from, to),
    queryFn: () =>
      get<SalesReport>(`/api/reports/sales?${query({ from, to, tz })}`),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/** CSV download URLs (the browser fetches them with the session cookie). */
export const csvUrl = {
  payments: (params: FetchPaymentsParams) =>
    `/api/payments?${query({ ...params, format: 'csv', pageIndex: undefined, pageSize: undefined })}`,
  sales: (from: string, to: string) =>
    `/api/reports/sales?${query({ from, to, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, format: 'csv' })}`,
};
