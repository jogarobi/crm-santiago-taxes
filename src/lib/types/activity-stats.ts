export interface ActivityStats {
  totals: { clients: number; businesses: number };
  /** Clients created in the range, never counting the June 2026 bulk import. */
  newClients: number;
  newClientsCountedFrom: string;
  /** Non-cancelled appointments starting in the range. */
  appointments: number;
  appointmentsByService: { name: string; count: number }[];
  /** Logged contacts (calls, walk-ins, emails...) in the range. */
  contacts: number;
  contactsByType: { name: string; count: number }[];
  completedTasks: number;
  /** Businesses whose formation month is this month (annual report due). */
  businessesDue: {
    id: number;
    name: string;
    establishedAt: string | null;
    accountId: number | null;
  }[];
}
