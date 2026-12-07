export interface BookkeepingRow {
  /** The Bookkeeping work item. */
  taskId: number;
  businessId: number;
  businessName: string;
  /** Owning client, for the business profile link. */
  accountId: number | null;
  staffName: string | null;
  stageName: string | null;
  /** 'YYYY-MM-DD', first day of the last reconciled month. */
  reconciledThrough: string | null;
  /** 0 = up to date; null = never reconciled. */
  monthsBehind: number | null;
  lastActivityAt: string | null;
}
