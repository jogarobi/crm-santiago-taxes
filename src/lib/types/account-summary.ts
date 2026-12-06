export interface AccountSummary {
  openTasks: number;
  /** Staff with open tasks for this client, most tasks first. */
  workingOn: { staffId: number; name: string }[];
  nextAppointment: {
    startAt: string;
    service: string | null;
    staffName: string | null;
  } | null;
  /** Last contact or appointment entry in history. */
  lastContactAt: string | null;
  /**
   * Last completed Square order for the client's Square customer. Null when the
   * client has no Square id, the viewer lacks payment:read, or Square fails.
   */
  lastPayment: { amountCents: number; currency: string; at: string } | null;
}
