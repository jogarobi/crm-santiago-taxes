export interface Money {
  cents: number;
  currency: string;
}

/** Month-level cards at the top of the home screen. */
export interface DashboardOverview {
  clients: { total: number; newThisMonth: number };
  appointmentsToday: { total: number; unconfirmed: number };
  /** Open cases for tax-return services; waitingDocs = stage name mentions documents. */
  returns: { inProgress: number; waitingDocs: number };
  /** Square payments this month: completed (net of refunds) and still pending. */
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
