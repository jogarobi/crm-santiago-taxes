export interface SearchClientResult {
  id: number;
  name: string;
  ssnLastFour: string | null;
  flag: string | null;
  phone: string | null;
  email: string | null;
  openTasks: number;
  nextAppointmentAt: string | null;
  /** Services of the client's open cases. */
  openCases: string[];
}

export interface SearchBusinessResult {
  id: number;
  name: string;
  /** Last 4 digits of the EIN only. */
  einLastFour: string | null;
  /** Owning client, used to build the nested profile link. Null if unlinked. */
  accountId: number | null;
  openTasks: number;
  /** Services of the business's open cases. */
  openCases: string[];
}

export interface SearchResponse {
  clients: SearchClientResult[];
  businesses: SearchBusinessResult[];
}
