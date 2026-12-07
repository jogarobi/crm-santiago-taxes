export interface ClientLogin {
  id: number;
  /** Set when the login belongs to a client. */
  accountId: number | null;
  /** Set when the login belongs to a business. */
  businessId: number | null;
  /** Name of the owning business, when there is one. */
  businessName: string | null;
  label: string;
  username: string;
  url: string | null;
  notes: string | null;
  createdAt: string | null;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** Who a stored login belongs to: a client or a business. */
export type LoginOwner = { accountId: number } | { businessId: number };

export interface CreateClientLoginInput {
  label: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
}

export interface UpdateClientLoginInput {
  label?: string;
  username?: string;
  password?: string;
  url?: string;
  notes?: string;
}
