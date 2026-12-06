export interface SalesDay {
  /** YYYY-MM-DD in the requested time zone. */
  date: string;
  grossCents: number;
  refundCents: number;
  feeCents: number;
  netCents: number;
  payments: number;
}

export interface SalesReport {
  from: string;
  to: string;
  currency: string;
  totals: {
    grossCents: number;
    refundCents: number;
    feeCents: number;
    netCents: number;
    payments: number;
    averageCents: number;
  };
  /** One entry per day in the range, including days with no sales. */
  days: SalesDay[];
  /** Order line items grouped by item name, largest first (top 12 + Other). */
  byItem: { name: string; cents: number; quantity: number }[];
  /** Gross by Square customer, largest first (top 50). */
  byCustomer: {
    squareCustomerId: string | null;
    accountId: number | null;
    name: string;
    cents: number;
    payments: number;
  }[];
}
