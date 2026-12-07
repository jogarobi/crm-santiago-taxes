export interface PaymentRow {
  id: string;
  createdAt: string;
  status: string;
  grossCents: number;
  refundCents: number;
  feeCents: number;
  netCents: number;
  currency: string;
  sourceType: string;
  methodLabel: string;
  receiptUrl: string | null;
  receiptNumber: string | null;
  orderId: string | null;
  customer: {
    squareId: string;
    accountId: number | null;
    name: string;
    /** Set when the Square customer is linked to a business. */
    businessId?: number | null;
    businessPath?: string | null;
  } | null;
}

export interface PaymentsSummary {
  count: number;
  grossCents: number;
  refundCents: number;
  feeCents: number;
  netCents: number;
  averageCents: number;
  refundedCount: number;
  /** Completed gross by payment method family (Card, Cash, ...). */
  byMethod: { method: string; cents: number; count: number }[];
}

export interface PaymentsResponse {
  data: PaymentRow[];
  meta: { total: number; pageSize: number; pageIndex: number; totalPages: number };
  summary: PaymentsSummary;
  /** Values present in the range, for the filter menus. */
  facets: { statuses: string[]; methods: string[] };
}

export interface PaymentDetail extends PaymentRow {
  note: string | null;
  lines: { name: string; cents: number; quantity: number }[];
}

export type PaymentSort = 'newest' | 'oldest' | 'largest' | 'smallest';

export interface FetchPaymentsParams {
  from: string;
  to: string;
  status?: string;
  method?: string;
  q?: string;
  accountId?: number;
  sort?: PaymentSort;
  pageIndex?: number;
  pageSize?: number;
}
