import { NextResponse } from 'next/server';
import { apiRequirePermission, hasPermission } from '@/lib/auth-utils';
import {
  listPayments,
  loadOrderLines,
  parseRange,
  resolveCustomers,
} from '@/lib/server/sales';
import { csvResponse, dollars, toCsv } from '@/lib/server/csv';
import type { SalesDay, SalesReport } from '@/lib/types/sales';

const TOP_ITEMS = 12;
const TOP_CUSTOMERS = 50;

function localDay(iso: string, tz: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function validTz(tz: string | null): string {
  if (!tz) return 'America/New_York';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'America/New_York';
  }
}

/**
 * GET /api/reports/sales?from=&to=&tz=&format=csv
 *
 * Square sales for a range: daily gross / refunds / fees / net, totals, sales
 * by order line item, and revenue by customer. Only COMPLETED payments count.
 * format=csv (daily rows) needs report:export.
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ report: ['read'] });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const range = parseRange(searchParams.get('from'), searchParams.get('to'));
    if (typeof range === 'string') {
      return NextResponse.json({ error: range }, { status: 400 });
    }
    const tz = validTz(searchParams.get('tz'));
    const wantsCsv = searchParams.get('format') === 'csv';
    if (wantsCsv && !(await hasPermission({ report: ['export'] }))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const payments = (await listPayments(range.from, range.to)).filter(
      (p) => p.status === 'COMPLETED',
    );
    const currency = payments[0]?.currency ?? 'USD';

    // Daily buckets, including empty days.
    const days = new Map<string, SalesDay>();
    const end = localDay(range.to, tz);
    for (
      let d = new Date(`${localDay(range.from, tz)}T12:00:00Z`);
      d.toISOString().slice(0, 10) <= end;
      d = new Date(d.getTime() + 86_400_000)
    ) {
      const key = d.toISOString().slice(0, 10);
      days.set(key, {
        date: key,
        grossCents: 0,
        refundCents: 0,
        feeCents: 0,
        netCents: 0,
        payments: 0,
      });
    }
    for (const p of payments) {
      const day = days.get(localDay(p.createdAt, tz));
      if (!day) continue;
      day.grossCents += p.grossCents;
      day.refundCents += p.refundCents;
      day.feeCents += p.feeCents;
      day.netCents += p.netCents;
      day.payments += 1;
    }
    const dayList = Array.from(days.values());

    if (wantsCsv) {
      return csvResponse(
        `sales-${dayList[0]?.date}-to-${dayList.at(-1)?.date}.csv`,
        toCsv(
          ['Date', 'Payments', 'Gross', 'Refunds', 'Fees', 'Net'],
          dayList.map((d) => [
            d.date,
            d.payments,
            dollars(d.grossCents),
            dollars(d.refundCents),
            dollars(d.feeCents),
            dollars(d.netCents),
          ]),
        ),
      );
    }

    const totals = dayList.reduce(
      (t, d) => ({
        grossCents: t.grossCents + d.grossCents,
        refundCents: t.refundCents + d.refundCents,
        feeCents: t.feeCents + d.feeCents,
        netCents: t.netCents + d.netCents,
        payments: t.payments + d.payments,
      }),
      { grossCents: 0, refundCents: 0, feeCents: 0, netCents: 0, payments: 0 },
    );

    // Sales by item, from the orders behind the payments.
    let byItem: SalesReport['byItem'] = [];
    try {
      // Each order once: an order paid in two payments (split tender, a
      // deposit plus balance) must not count its items twice.
      const orderIds = Array.from(
        new Set(payments.map((p) => p.orderId).filter((id): id is string => !!id)),
      );
      const lines = await loadOrderLines(orderIds);
      const items = new Map<string, { cents: number; quantity: number }>();
      for (const orderId of orderIds) {
        for (const li of lines.get(orderId) ?? []) {
          const it = items.get(li.name) ?? { cents: 0, quantity: 0 };
          it.cents += li.cents;
          it.quantity += li.quantity;
          items.set(li.name, it);
        }
      }
      const sorted = Array.from(items, ([name, v]) => ({ name, ...v })).sort(
        (a, b) => b.cents - a.cents,
      );
      byItem = sorted.slice(0, TOP_ITEMS);
      const rest = sorted.slice(TOP_ITEMS);
      if (rest.length) {
        byItem.push({
          name: `Other (${rest.length})`,
          cents: rest.reduce((s, i) => s + i.cents, 0),
          quantity: rest.reduce((s, i) => s + i.quantity, 0),
        });
      }
    } catch (error) {
      console.error(
        'Square orders lookup failed:',
        error instanceof Error ? error.message : 'unknown error',
      );
    }

    // Revenue by customer.
    const byCustomerMap = new Map<
      string,
      { cents: number; payments: number }
    >();
    for (const p of payments) {
      const key = p.customerId ?? '';
      const c = byCustomerMap.get(key) ?? { cents: 0, payments: 0 };
      c.cents += p.grossCents - p.refundCents;
      c.payments += 1;
      byCustomerMap.set(key, c);
    }
    const top = Array.from(byCustomerMap, ([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.cents - a.cents)
      .slice(0, TOP_CUSTOMERS);
    const names = await resolveCustomers(top.map((c) => c.id).filter(Boolean));

    return NextResponse.json<SalesReport>({
      from: range.from,
      to: range.to,
      currency,
      totals: {
        ...totals,
        averageCents: totals.payments
          ? Math.round(totals.grossCents / totals.payments)
          : 0,
      },
      days: dayList,
      byItem,
      byCustomer: top.map((c) => ({
        squareCustomerId: c.id || null,
        accountId: names.get(c.id)?.accountId ?? null,
        name: c.id
          ? (names.get(c.id)?.name ?? 'Square customer')
          : 'No customer on payment',
        cents: c.cents,
        payments: c.payments,
      })),
    });
  } catch (error) {
    console.error(
      'Error building sales report:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to build sales report' },
      { status: 500 },
    );
  }
}
