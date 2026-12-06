export interface Money {
  cents: number;
  currency: string;
}

/** Month-to-date context for the day shown on the home screen. */
export interface MonthContext {
  clients: { total: number; newInMonth: number };
  /** Distinct clients with a (non-system) history entry in the month. */
  servedInMonth: number;
  /** Live: open cases for tax-return services; waitingDocs = stage name mentions documents. */
  returns: { inProgress: number; waitingDocs: number };
  /** Square payments in the month so far: completed (net of refunds) and pending. */
  collectedMonth: { collected: Money; pending: Money } | null;
  canSeePayments: boolean;
}

export interface AgendaItem {
  id: string;
  startAt: string;
  accountId: number | null;
  accountName: string;
  service: string | null;
  staffName: string | null;
  status: string;
}

export interface DayVisit {
  accountId: number;
  accountName: string;
  /** First history entry or appointment time that day. */
  time: string;
  isNewClient: boolean;
  service: string | null;
  staffName: string | null;
  caseId: number | null;
  /** 'finished' (case closed that day), 'stage' (open case), 'appointment', 'contact'. */
  statusKind: 'finished' | 'stage' | 'appointment' | 'contact';
  /** Stage name for 'stage'. */
  statusLabel: string | null;
}

/** Square total for a period, loaded apart from the rest of DayStats. */
export interface PeriodCollected {
  collected: (Money & { payments: number }) | null;
  canSeePayments: boolean;
}

export interface DayStats {
  peopleServed: number;
  newClients: number;
  /** Cases closed (moved to a final stage) that day. */
  servicesFinished: number;
  /** Completed Square payments minus refunds. Null if hidden or Square failed. */
  collected: (Money & { payments: number }) | null;
  canSeePayments: boolean;
  agenda: AgendaItem[];
  visits: DayVisit[];
  byService: { name: string; count: number }[];
  byStaff: { name: string; count: number }[];
}
