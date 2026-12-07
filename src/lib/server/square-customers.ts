import 'server-only';
import type { Square } from 'square';
import { square } from '@/app/api/clients';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory } from '@/lib/history';
import { phoneDigits, toE164 } from '@/lib/utils/phone';

type SessionLike = { user: { id: string; email: string } };

/**
 * A link that can't be made, such as a Square customer that already belongs
 * to another client. `status` is the HTTP status a route should answer with.
 */
export class SquareLinkError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}

/** Whether an error is a Postgres unique violation (the squareId index). */
function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === '23505';
}

/** Who a Square customer is linked to: a client, a business, or nobody. */
export async function squareOwner(
  squareCustomerId: string,
): Promise<{ kind: 'client' | 'business'; id: number } | null> {
  const [client, business] = await Promise.all([
    supabaseAdmin
      .from('Clients')
      .select('id')
      .eq('squareId', squareCustomerId)
      .maybeSingle(),
    supabaseAdmin
      .from('Businesses')
      .select('id')
      .eq('squareId', squareCustomerId)
      .maybeSingle(),
  ]);
  if (client.error) throw client.error;
  if (business.error) throw business.error;
  if (client.data) return { kind: 'client', id: client.data.id };
  if (business.data) return { kind: 'business', id: business.data.id };
  return null;
}

/** Square customer ids (of `ids`) already linked to any client or business. */
async function linkedSquareIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const [clients, businesses] = await Promise.all([
    supabaseAdmin.from('Clients').select('squareId').in('squareId', ids),
    supabaseAdmin.from('Businesses').select('squareId').in('squareId', ids),
  ]);
  if (clients.error) throw clients.error;
  if (businesses.error) throw businesses.error;
  return new Set(
    [...(clients.data ?? []), ...(businesses.data ?? [])]
      .map((r) => r.squareId)
      .filter((id): id is string => !!id),
  );
}

/**
 * Links a CRM client to a Square customer. This is the only place that sets
 * Clients.squareId: it also attaches that customer's unlinked appointments
 * to the client and logs history. Returns how many appointments it attached.
 */
export async function linkClientToSquare({
  clientId,
  squareCustomerId,
  session,
  source,
}: {
  clientId: number;
  squareCustomerId: string;
  session?: SessionLike | null;
  /** Shown in the history entry, e.g. "match job" or "payments". */
  source?: string;
}): Promise<{ appointmentsLinked: number }> {
  const owner = await squareOwner(squareCustomerId);
  if (owner && !(owner.kind === 'client' && owner.id === clientId)) {
    throw new SquareLinkError(
      owner.kind === 'business'
        ? 'This Square customer is already linked to a business.'
        : 'This Square customer is already linked to another client.',
    );
  }

  const { data: client, error: clientError } = await supabaseAdmin
    .from('Clients')
    .select('id, squareId')
    .eq('id', clientId)
    .maybeSingle();
  if (clientError) throw clientError;
  if (!client) throw new SquareLinkError('Client not found.', 404);
  if (client.squareId && client.squareId !== squareCustomerId) {
    throw new SquareLinkError(
      'This client is already linked to a different Square customer. Unlink it first.',
    );
  }

  if (!client.squareId) {
    const { error } = await supabaseAdmin
      .from('Clients')
      .update({
        squareId: squareCustomerId,
        updatedAt: new Date().toISOString(),
        updatedBy: session?.user.id ?? 'system',
      })
      .eq('id', clientId);
    if (error) {
      if (isUniqueViolation(error)) {
        throw new SquareLinkError(
          'This Square customer is already linked to another client.',
        );
      }
      throw error;
    }
  }

  const { data: attached, error: apptError } = await supabaseAdmin
    .from('Appointments')
    .update({ clientId, updatedAt: new Date().toISOString() })
    .eq('clientSquareId', squareCustomerId)
    .is('clientId', null)
    .select('id');
  if (apptError) throw apptError;
  const appointmentsLinked = attached?.length ?? 0;

  if (!client.squareId) {
    await logHistory({
      session,
      clientId,
      category: 'system',
      title: `Linked to Square customer${source ? ` (${source})` : ''}`,
      body:
        appointmentsLinked > 0
          ? `${appointmentsLinked} Square appointment${appointmentsLinked === 1 ? '' : 's'} attached.`
          : null,
    });
  }

  return { appointmentsLinked };
}

/**
 * Removes a client's Square link. Appointments already attached stay
 * attached. A match-job row for that customer is marked unlinked so the job
 * never relinks it.
 */
export async function unlinkClientFromSquare({
  clientId,
  session,
  reason,
}: {
  clientId: number;
  session?: SessionLike | null;
  reason?: string;
}): Promise<void> {
  const { data: client, error } = await supabaseAdmin
    .from('Clients')
    .select('squareId')
    .eq('id', clientId)
    .maybeSingle();
  if (error) throw error;
  if (!client) throw new SquareLinkError('Client not found.', 404);
  if (!client.squareId) return;

  const now = new Date().toISOString();
  const actor = session?.user.id ?? 'system';
  const { error: updateError } = await supabaseAdmin
    .from('Clients')
    .update({ squareId: null, updatedAt: now, updatedBy: actor })
    .eq('id', clientId);
  if (updateError) throw updateError;

  await supabaseAdmin
    .from('SquareCustomerMatches')
    .update({ status: 'unlinked', decidedBy: actor, decidedAt: now })
    .eq('squareCustomerId', client.squareId)
    .eq('status', 'linked');

  await logHistory({
    session,
    clientId,
    category: 'system',
    title: reason ?? 'Unlinked from Square customer',
  });
}

/**
 * Square customers with this exact phone (or, if none, this exact email),
 * most recently updated first. Square often has duplicates of one person.
 */
export async function findSquareCustomers({
  phone,
  email,
}: {
  phone?: string | null;
  email?: string | null;
}): Promise<string[]> {
  const search = async (filter: Square.CustomerFilter) => {
    const res = await square.customers.search({
      limit: BigInt(10),
      query: { filter, sort: { field: 'DEFAULT', order: 'DESC' } },
    });
    return (res.customers ?? [])
      .filter((c) => c.id)
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
      .map((c) => c.id as string);
  };
  const e164 = toE164(phone);
  if (e164) {
    const ids = await search({ phoneNumber: { exact: e164 } });
    if (ids.length > 0) return ids;
  }
  const mail = email?.trim().toLowerCase();
  if (mail) return search({ emailAddress: { exact: mail } });
  return [];
}

/**
 * Makes sure a client has a Square customer: reuses the one already linked,
 * else links a single existing Square customer with the same phone or email
 * (if nobody else has it), else creates one. Returns its id.
 */
export async function ensureSquareCustomer(
  clientId: number,
  session?: SessionLike | null,
): Promise<{ squareId: string; created: boolean }> {
  const { data: client, error } = await supabaseAdmin
    .from('Clients')
    .select(
      'id, firstName, lastName, address, city, state, zipCode, squareId, Contacts(contactType, contactValue, createdAt)',
    )
    .eq('id', clientId)
    .maybeSingle();
  if (error) throw error;
  if (!client) throw new SquareLinkError('Client not found.', 404);
  if (client.squareId) return { squareId: client.squareId, created: false };

  const contacts = [...(client.Contacts ?? [])].sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : -1,
  );
  const phone =
    contacts.find(
      (c) =>
        c.contactType.toLowerCase().includes('phone') &&
        phoneDigits(c.contactValue),
    )?.contactValue ?? null;
  const email =
    contacts
      .find((c) => c.contactType.toLowerCase().includes('email'))
      ?.contactValue.trim() || null;

  // Reuse the most recently updated Square customer with this phone or
  // email that no other client has, rather than adding another duplicate.
  const found = await findSquareCustomers({ phone, email });
  if (found.length > 0) {
    const used = await linkedSquareIds(found);
    const existing = found.find((id) => !used.has(id));
    if (existing) {
      await linkClientToSquare({
        clientId,
        squareCustomerId: existing,
        session,
        source: 'matched existing Square customer',
      });
      return { squareId: existing, created: false };
    }
  }

  const hasAddress = !!(client.address || client.city);
  const res = await square.customers.create({
    idempotencyKey: `crm-client-${clientId}`,
    givenName: client.firstName,
    familyName: client.lastName,
    phoneNumber: toE164(phone) ?? undefined,
    emailAddress: email ?? undefined,
    referenceId: String(clientId),
    ...(hasAddress
      ? {
          address: {
            addressLine1: client.address || undefined,
            locality: client.city || undefined,
            administrativeDistrictLevel1: client.state || undefined,
            postalCode: client.zipCode ? String(client.zipCode) : undefined,
            country: 'US',
          },
        }
      : {}),
  });
  const squareId = res.customer?.id;
  if (!squareId) throw new Error('Square did not return a customer id');

  await linkClientToSquare({
    clientId,
    squareCustomerId: squareId,
    session,
    source: 'created in Square',
  });
  return { squareId, created: true };
}

/**
 * Adds a phone or email from Square to the client's contacts when the client
 * doesn't have it yet. Never changes or removes existing contacts. History
 * shows only the last 4 phone digits or the email domain.
 */
export async function addSquareContacts(
  clientId: number,
  { phone, email }: { phone?: string | null; email?: string | null },
): Promise<number> {
  const { data: contacts, error } = await supabaseAdmin
    .from('Contacts')
    .select('contactType, contactValue')
    .eq('clientId', clientId);
  if (error) throw error;

  const phones = new Set<string>();
  const emails = new Set<string>();
  for (const c of contacts ?? []) {
    const type = c.contactType.toLowerCase();
    if (type.includes('phone')) {
      const digits = phoneDigits(c.contactValue);
      if (digits) phones.add(digits);
    } else if (type.includes('email')) {
      emails.add(c.contactValue.trim().toLowerCase());
    }
  }

  const now = new Date().toISOString();
  const added: { contactType: string; contactValue: string; note: string }[] =
    [];
  const digits = phoneDigits(phone);
  if (digits && !phones.has(digits)) {
    added.push({
      contactType: 'phone',
      contactValue: digits,
      note: `phone ending ${digits.slice(-4)}`,
    });
  }
  const mail = email?.trim().toLowerCase();
  if (mail && mail.includes('@') && !emails.has(mail)) {
    added.push({
      contactType: 'email',
      contactValue: mail,
      note: `email at ${mail.split('@')[1]}`,
    });
  }
  if (added.length === 0) return 0;

  const { error: insertError } = await supabaseAdmin.from('Contacts').insert(
    added.map((a) => ({
      clientId,
      contactType: a.contactType,
      contactValue: a.contactValue,
      createdAt: now,
      createdBy: 'square',
    })),
  );
  if (insertError) throw insertError;

  await logHistory({
    clientId,
    category: 'system',
    title: `Square added ${added.map((a) => a.note).join(' and ')}`,
    createdBy: 'square',
  });
  return added.length;
}

/**
 * Links a business to a Square customer, so its Square payments show under
 * the business. Refused when the customer belongs to a client or another
 * business. Logs history on the business.
 */
export async function linkBusinessToSquare({
  businessId,
  squareCustomerId,
  session,
  source,
}: {
  businessId: number;
  squareCustomerId: string;
  session?: SessionLike | null;
  source?: string;
}): Promise<void> {
  const owner = await squareOwner(squareCustomerId);
  if (owner && !(owner.kind === 'business' && owner.id === businessId)) {
    throw new SquareLinkError(
      owner.kind === 'client'
        ? 'This Square customer is already linked to a client.'
        : 'This Square customer is already linked to another business.',
    );
  }

  const { data: business, error } = await supabaseAdmin
    .from('Businesses')
    .select('id, squareId')
    .eq('id', businessId)
    .maybeSingle();
  if (error) throw error;
  if (!business) throw new SquareLinkError('Business not found.', 404);
  if (business.squareId === squareCustomerId) return;
  if (business.squareId) {
    throw new SquareLinkError(
      'This business is already linked to a different Square customer. Unlink it first.',
    );
  }

  const { error: updateError } = await supabaseAdmin
    .from('Businesses')
    .update({
      squareId: squareCustomerId,
      updatedAt: new Date().toISOString(),
      updatedBy: session?.user.id ?? 'system',
    })
    .eq('id', businessId);
  if (updateError) {
    if (isUniqueViolation(updateError)) {
      throw new SquareLinkError(
        'This Square customer is already linked to another business.',
      );
    }
    throw updateError;
  }

  await logHistory({
    session,
    businessId,
    category: 'system',
    title: `Linked to Square customer${source ? ` (${source})` : ''}`,
  });
}

/** Removes a business's Square link and retires its match-job row. */
export async function unlinkBusinessFromSquare({
  businessId,
  session,
  reason,
}: {
  businessId: number;
  session?: SessionLike | null;
  reason?: string;
}): Promise<void> {
  const { data: business, error } = await supabaseAdmin
    .from('Businesses')
    .select('squareId')
    .eq('id', businessId)
    .maybeSingle();
  if (error) throw error;
  if (!business) throw new SquareLinkError('Business not found.', 404);
  if (!business.squareId) return;

  const now = new Date().toISOString();
  const actor = session?.user.id ?? 'system';
  const { error: updateError } = await supabaseAdmin
    .from('Businesses')
    .update({ squareId: null, updatedAt: now, updatedBy: actor })
    .eq('id', businessId);
  if (updateError) throw updateError;

  await supabaseAdmin
    .from('SquareCustomerMatches')
    .update({ status: 'unlinked', decidedBy: actor, decidedAt: now })
    .eq('squareCustomerId', business.squareId)
    .eq('status', 'linked');

  await logHistory({
    session,
    businessId,
    category: 'system',
    title: reason ?? 'Unlinked from Square customer',
  });
}
