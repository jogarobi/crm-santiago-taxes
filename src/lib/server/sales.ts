import 'server-only';
import { square } from '@/app/api/clients';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ttlCache } from '@/lib/server/ttl-cache';

/** A Square payment reduced to what the CRM reports on. Amounts in cents. */
export interface SalePayment {
  id: string;
  createdAt: string;
  status: string;
  grossCents: number;
  refundCents: number;
  feeCents: number;
  netCents: number;
  currency: string;
  /** CARD, CASH, EXTERNAL, WALLET, BANK_ACCOUNT, ... */
  sourceType: string;
  /** "Visa •4242", "Cash", "Zelle", ... */
  methodLabel: string;
  customerId: string | null;
  orderId: string | null;
  receiptUrl: string | null;
  receiptNumber: string | null;
  note: string | null;
}

export const MAX_RANGE_DAYS = 366;

function cents(m?: { amount?: bigint | null } | null): number {
  return Number(m?.amount ?? 0);
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

type SquarePayment = Awaited<ReturnType<typeof square.payments.get>>['payment'];

export function normalizePayment(p: NonNullable<SquarePayment>): SalePayment {
  const gross = cents(p.amountMoney) + cents(p.tipMoney);
  const refund = cents(p.refundedMoney);
  const fee = (p.processingFee ?? []).reduce(
    (sum, f) => sum + cents(f.amountMoney),
    0,
  );
  const sourceType = p.sourceType ?? 'OTHER';
  let methodLabel = titleCase(sourceType);
  if (sourceType === 'CARD' && p.cardDetails?.card) {
    const brand = titleCase(p.cardDetails.card.cardBrand ?? 'Card');
    methodLabel = p.cardDetails.card.last4
      ? `${brand} •${p.cardDetails.card.last4}`
      : brand;
  } else if (sourceType === 'EXTERNAL' && p.externalDetails?.type) {
    methodLabel = titleCase(p.externalDetails.type);
  } else if (sourceType === 'WALLET' && p.walletDetails?.brand) {
    methodLabel = titleCase(p.walletDetails.brand);
  }
  return {
    id: p.id ?? '',
    createdAt: p.createdAt ?? '',
    status: p.status ?? 'UNKNOWN',
    grossCents: gross,
    refundCents: refund,
    feeCents: fee,
    netCents: p.status === 'COMPLETED' ? gross - refund - fee : 0,
    currency: p.amountMoney?.currency ?? 'USD',
    sourceType,
    methodLabel,
    customerId: p.customerId ?? null,
    orderId: p.orderId ?? null,
    receiptUrl: p.receiptUrl ?? null,
    receiptNumber: p.receiptNumber ?? null,
    note: p.note ?? null,
  };
}

const paymentsCache = ttlCache<SalePayment[]>(2 * 60 * 1000, 30);

/**
 * Every Square payment created in [from, to], newest first, across all
 * pages. Cached for two minutes per range.
 */
export function listPayments(from: string, to: string): Promise<SalePayment[]> {
  return paymentsCache(`${from}|${to.slice(0, 16)}`, async () => {
    const out: SalePayment[] = [];
    const page = await square.payments.list({
      beginTime: from,
      endTime: to,
      sortOrder: 'DESC',
      limit: 100,
    });
    for await (const p of page) out.push(normalizePayment(p));
    return out;
  });
}

export type CustomerRef = {
  accountId: number | null;
  name: string;
  /** Set when the Square customer is linked to a business. */
  businessId?: number | null;
  /** Profile URL of the linked business. */
  businessPath?: string | null;
};

/**
 * Names for Square customer ids: CRM clients first (Clients.squareId), then
 * businesses (Businesses.squareId), then Square's own customer record.
 */
export async function resolveCustomers(
  ids: string[],
): Promise<Map<string, CustomerRef>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const out = new Map<string, CustomerRef>();
  if (unique.length === 0) return out;

  for (let i = 0; i < unique.length; i += 200) {
    const { data, error } = await supabaseAdmin
      .from('Clients')
      .select('id, firstName, lastName, squareId')
      .in('squareId', unique.slice(i, i + 200));
    if (error) throw error;
    for (const c of data ?? []) {
      if (c.squareId) {
        out.set(c.squareId, {
          accountId: c.id,
          name: `${c.firstName} ${c.lastName}`.trim(),
        });
      }
    }
  }

  const notClients = unique.filter((id) => !out.has(id));
  for (let i = 0; i < notClients.length; i += 200) {
    const { data, error } = await supabaseAdmin
      .from('Businesses')
      .select('id, name, squareId, ClientBusiness(clientId)')
      .in('squareId', notClients.slice(i, i + 200));
    if (error) throw error;
    for (const b of data ?? []) {
      if (!b.squareId) continue;
      const ownerId = b.ClientBusiness?.[0]?.clientId;
      out.set(b.squareId, {
        accountId: null,
        name: b.name,
        businessId: b.id,
        businessPath: ownerId
          ? `/clients/${ownerId}/businesses/${b.id}`
          : '/businesses',
      });
    }
  }

  const missing = unique.filter((id) => !out.has(id));
  for (let i = 0; i < missing.length; i += 100) {
    try {
      const res = await square.customers.bulkRetrieveCustomers({
        customerIds: missing.slice(i, i + 100),
      });
      for (const [id, r] of Object.entries(res.responses ?? {})) {
        const c = r.customer;
        const name =
          [c?.givenName, c?.familyName].filter(Boolean).join(' ') ||
          c?.companyName;
        if (name) out.set(id, { accountId: null, name });
      }
    } catch (error) {
      console.error(
        'Square customer lookup failed:',
        error instanceof Error ? error.message : 'unknown error',
      );
    }
  }
  return out;
}

export type OrderLine = { name: string; cents: number; quantity: number };

const ordersCache = ttlCache<Map<string, OrderLine[]>>(10 * 60 * 1000, 30);

/** Line items of the given Square orders (orders don't change once paid). */
export function loadOrderLines(
  orderIds: string[],
): Promise<Map<string, OrderLine[]>> {
  const unique = Array.from(new Set(orderIds.filter(Boolean))).sort();
  return ordersCache(unique.join(','), async () => {
    const out = new Map<string, OrderLine[]>();
    for (let i = 0; i < unique.length; i += 100) {
      const res = await square.orders.batchGet({
        locationId: process.env.SQUARE_LOCATION_ID,
        orderIds: unique.slice(i, i + 100),
      });
      for (const o of res.orders ?? []) {
        if (!o.id) continue;
        out.set(
          o.id,
          (o.lineItems ?? []).map((li) => ({
            name: li.name || li.variationName || 'Custom amount',
            cents: cents(li.totalMoney),
            quantity: Number(li.quantity) || 1,
          })),
        );
      }
    }
    return out;
  });
}

/** Validates a from/to range. Returns an error message or the ISO pair. */
export function parseRange(
  from: string | null,
  to: string | null,
): { from: string; to: string } | string {
  if (!from || !to || isNaN(Date.parse(from)) || isNaN(Date.parse(to))) {
    return 'from and to are required ISO dates';
  }
  const f = new Date(from).toISOString();
  const t = new Date(to).toISOString();
  const days = (Date.parse(t) - Date.parse(f)) / 86_400_000;
  if (days <= 0) return 'to must be after from';
  if (days > MAX_RANGE_DAYS)
    return `Range is limited to ${MAX_RANGE_DAYS} days`;
  return { from: f, to: t };
}
