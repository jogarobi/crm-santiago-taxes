export const HISTORY_CATEGORIES = [
  'work',
  'contact',
  'note',
  'appointment',
  'payment',
  'system',
] as const;

export type HistoryCategory = (typeof HISTORY_CATEGORIES)[number];

export interface HistoryEntry {
  id: number;
  accountId: number | null;
  businessId: number | null;
  /** Business name, or the client's full name, when the entry has one. */
  partyName: string | null;
  /** Profile URL of the client or business, when there is one. */
  partyHref: string | null;
  /** Status log: previous and new stage name or status label. */
  fromStatus: string | null;
  toStatus: string | null;
  category: HistoryCategory;
  title: string;
  body: string | null;
  entity: string | null;
  entityId: number | null;
  /** Activity type for contact entries, such as "Call" or "Walk-in". */
  typeName: string | null;
  typeIcon: string | null;
  /** Service name when the entry is linked to a service. */
  serviceName: string | null;
  staffId: number | null;
  /** Staff full name, or null for system entries. */
  staffName: string | null;
  occurredAt: string;
  createdAt: string;
}

export interface HistoryPage {
  entries: HistoryEntry[];
  /** Pass back as `cursor` to load the next page. Null when there are no more. */
  nextCursor: string | null;
}
