import 'server-only';
import { square } from '@/app/api/clients';
import { ttlCache } from '@/lib/server/ttl-cache';

const cache = ttlCache<Awaited<ReturnType<typeof load>>>(2 * 60 * 1000);

/**
 * Sums Square payments created in [from, to]. Completed payments count net of
 * refunds; APPROVED/PENDING count as pending. Null when Square fails.
 */
export async function sumSquarePayments(from: string, to: string) {
  // Keyed by minute so "now" ranges share an entry for a couple of minutes.
  return cache(`${from}|${to.slice(0, 16)}`, () => load(from, to));
}

async function load(from: string, to: string) {
  try {
    let collected = 0;
    let pending = 0;
    let payments = 0;
    let currency = 'USD';
    const page = await square.payments.list({
      beginTime: from,
      endTime: to,
      limit: 100,
    });
    for await (const p of page) {
      const amount = Number(p.amountMoney?.amount ?? 0);
      currency = p.amountMoney?.currency ?? currency;
      if (p.status === 'COMPLETED') {
        collected += amount - Number(p.refundedMoney?.amount ?? 0);
        payments += 1;
      } else if (p.status === 'APPROVED' || p.status === 'PENDING') {
        pending += amount;
      }
    }
    return { collected, pending, payments, currency };
  } catch (error) {
    console.error(
      'Square payments lookup failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return null;
  }
}
