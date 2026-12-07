import 'server-only';
import { square } from '@/app/api/clients';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { phoneDigits } from '@/lib/utils/phone';

export type MatchRow = {
  squareCustomerId: string;
  squareName: string;
  squarePhone: string | null;
  squareEmail: string | null;
  status: 'linked' | 'ambiguous';
  clientId: number | null;
  candidateClientIds: number[];
  matchedOn: 'phone' | 'email' | 'both';
};

export type MatchSummary = {
  squareCustomers: number;
  alreadyLinked: number;
  alreadyDecided: number;
  toLink: number;
  toReview: number;
  /** Older duplicate Square customers of a client that gets (or has) a link. */
  duplicates: number;
  noMatch: number;
};

const PAGE = 1000;

async function pageAll<T>(
  load: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await load(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

function addTo(map: Map<string, Set<number>>, key: string, id: number) {
  const set = map.get(key) ?? new Set<number>();
  set.add(id);
  map.set(key, set);
}

/**
 * Compares every Square customer with CRM phone and email contacts.
 *
 * A customer is linked only when the match is unique both ways: it points at
 * exactly one client, and that client is matched by no other customer and has
 * no Square link yet. Other customers with candidates go to review. Customers
 * already linked, or already decided in SquareCustomerMatches, are skipped.
 */
export async function computeSquareMatches(): Promise<{
  rows: MatchRow[];
  summary: MatchSummary;
}> {
  const [contacts, linkedClients, decided] = await Promise.all([
    pageAll((from, to) =>
      supabaseAdmin
        .from('Contacts')
        .select('clientId, contactType, contactValue')
        .not('clientId', 'is', null)
        .order('id')
        .range(from, to),
    ),
    pageAll((from, to) =>
      supabaseAdmin
        .from('Clients')
        .select('id, squareId')
        .not('squareId', 'is', null)
        .order('id')
        .range(from, to),
    ),
    pageAll((from, to) =>
      supabaseAdmin
        .from('SquareCustomerMatches')
        .select('squareCustomerId')
        .in('status', ['linked', 'dismissed', 'unlinked'])
        .order('id')
        .range(from, to),
    ),
  ]);

  const byPhone = new Map<string, Set<number>>();
  const byEmail = new Map<string, Set<number>>();
  for (const c of contacts) {
    if (c.clientId === null) continue;
    const type = c.contactType.toLowerCase();
    if (type.includes('phone')) {
      const digits = phoneDigits(c.contactValue);
      if (digits) addTo(byPhone, digits, c.clientId);
    } else if (type.includes('email')) {
      const email = c.contactValue.trim().toLowerCase();
      if (email) addTo(byEmail, email, c.clientId);
    }
  }

  const linkedSquareIds = new Set(linkedClients.map((c) => c.squareId));
  const linkedClientIds = new Set(linkedClients.map((c) => c.id));
  const decidedIds = new Set(decided.map((d) => d.squareCustomerId));

  type Candidate = Omit<MatchRow, 'status' | 'clientId'> & {
    updatedAt: string;
  };
  const candidates: Candidate[] = [];
  const summary: MatchSummary = {
    squareCustomers: 0,
    alreadyLinked: 0,
    alreadyDecided: 0,
    toLink: 0,
    toReview: 0,
    duplicates: 0,
    noMatch: 0,
  };

  const pages = await square.customers.list({ limit: 100 });
  for await (const customer of pages) {
    if (!customer.id) continue;
    summary.squareCustomers++;
    if (linkedSquareIds.has(customer.id)) {
      summary.alreadyLinked++;
      continue;
    }
    if (decidedIds.has(customer.id)) {
      summary.alreadyDecided++;
      continue;
    }

    const digits = phoneDigits(customer.phoneNumber);
    const email = customer.emailAddress?.trim().toLowerCase() || null;
    const viaPhone = digits ? byPhone.get(digits) : undefined;
    const viaEmail = email ? byEmail.get(email) : undefined;
    const ids = new Set([...(viaPhone ?? []), ...(viaEmail ?? [])]);
    if (ids.size === 0) {
      summary.noMatch++;
      continue;
    }

    candidates.push({
      squareCustomerId: customer.id,
      squareName:
        [customer.givenName, customer.familyName].filter(Boolean).join(' ') ||
        customer.companyName ||
        '',
      squarePhone: customer.phoneNumber ?? null,
      squareEmail: customer.emailAddress ?? null,
      updatedAt: customer.updatedAt ?? customer.createdAt ?? '',
      candidateClientIds: Array.from(ids),
      matchedOn: viaPhone && viaEmail ? 'both' : viaPhone ? 'phone' : 'email',
    });
  }

  // Customers claiming each client. When every claimant points only at that
  // one client, they are duplicates of one person in Square: link the most
  // recently updated one and skip the rest (also when the client is already
  // linked). A client also claimed by a customer with several candidates
  // needs a person to choose.
  const claimants = new Map<number, Candidate[]>();
  for (const c of candidates) {
    for (const id of c.candidateClientIds) {
      claimants.set(id, [...(claimants.get(id) ?? []), c]);
    }
  }

  const rows: MatchRow[] = [];
  const handled = new Set<string>();
  for (const [clientId, group] of claimants) {
    if (!group.every((c) => c.candidateClientIds.length === 1)) continue;
    const newestFirst = [...group].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
    const winner = linkedClientIds.has(clientId) ? null : newestFirst[0];
    for (const c of newestFirst) {
      handled.add(c.squareCustomerId);
      if (c === winner) {
        summary.toLink++;
        rows.push(toRow(c, 'linked', clientId));
      } else {
        summary.duplicates++;
      }
    }
  }
  for (const c of candidates) {
    if (handled.has(c.squareCustomerId)) continue;
    summary.toReview++;
    rows.push(toRow(c, 'ambiguous', null));
  }

  return { rows, summary };
}

function toRow(
  c: Omit<MatchRow, 'status' | 'clientId'>,
  status: MatchRow['status'],
  clientId: number | null,
): MatchRow {
  return {
    squareCustomerId: c.squareCustomerId,
    squareName: c.squareName,
    squarePhone: c.squarePhone,
    squareEmail: c.squareEmail,
    candidateClientIds: c.candidateClientIds,
    matchedOn: c.matchedOn,
    status,
    clientId,
  };
}
