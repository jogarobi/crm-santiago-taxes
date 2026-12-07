import { NextResponse } from 'next/server';
import { apiRequirePermission, hasPermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  listPayments,
  parseRange,
  resolveCustomers,
  type SalePayment,
} from '@/lib/server/sales';
import { csvResponse, dollars, toCsv } from '@/lib/server/csv';
import type {
  PaymentRow,
  PaymentsResponse,
  PaymentSort,
} from '@/lib/types/payment';

/** "Card", "Cash", "Zelle"... for the method filter and breakdown. */
function methodFamily(p: SalePayment): string {
  return p.sourceType === 'CARD' ? 'Card' : p.methodLabel;
}

const SORTS: Record<PaymentSort, (a: SalePayment, b: SalePayment) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  largest: (a, b) => b.grossCents - a.grossCents,
  smallest: (a, b) => a.grossCents - b.grossCents,
};

/**
 * GET /api/payments?from=&to=&status=&method=&q=&accountId=&sort=&pageIndex=&pageSize=&format=csv
 *
 * Square payments in a date range (all pages, cached briefly), filtered and
 * sorted, with a summary of the filtered set. q matches the customer's name.
 * format=csv returns every filtered payment and needs report:export.
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ payment: ['read'] });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const range = parseRange(searchParams.get('from'), searchParams.get('to'));
    if (typeof range === 'string') {
      return NextResponse.json({ error: range }, { status: 400 });
    }
    const status = searchParams.get('status');
    const method = searchParams.get('method');
    const q = searchParams.get('q')?.trim().toLowerCase() ?? '';
    const accountId = Number(searchParams.get('accountId')) || null;
    const sort = (searchParams.get('sort') ?? 'newest') as PaymentSort;
    if (!SORTS[sort])
      return NextResponse.json({ error: 'Invalid sort' }, { status: 400 });
    const pageSize = Math.min(
      Math.max(Number(searchParams.get('pageSize')) || 50, 1),
      200,
    );
    const pageIndex = Math.max(Number(searchParams.get('pageIndex')) || 0, 0);
    const wantsCsv = searchParams.get('format') === 'csv';
    if (wantsCsv && !(await hasPermission({ report: ['export'] }))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const all = await listPayments(range.from, range.to);
    const customers = await resolveCustomers(
      all.map((p) => p.customerId).filter((id): id is string => !!id),
    );

    let squareIdForAccount: string | null = null;
    if (accountId) {
      const { data } = await supabaseAdmin
        .from('Clients')
        .select('squareId')
        .eq('id', accountId)
        .maybeSingle();
      squareIdForAccount = data?.squareId ?? '__none__';
    }

    const filtered = all
      .filter((p) => !status || p.status === status)
      .filter((p) => !method || methodFamily(p) === method)
      .filter((p) => !squareIdForAccount || p.customerId === squareIdForAccount)
      .filter((p) => {
        if (!q) return true;
        const name = p.customerId ? customers.get(p.customerId)?.name : '';
        return (
          (name ?? '').toLowerCase().includes(q) ||
          (p.receiptNumber ?? '').toLowerCase().includes(q) ||
          p.methodLabel.toLowerCase().includes(q)
        );
      })
      .sort(SORTS[sort]);

    const toRow = (p: SalePayment): PaymentRow => {
      const c = p.customerId ? customers.get(p.customerId) : undefined;
      return {
        id: p.id,
        createdAt: p.createdAt,
        status: p.status,
        grossCents: p.grossCents,
        refundCents: p.refundCents,
        feeCents: p.feeCents,
        netCents: p.netCents,
        currency: p.currency,
        sourceType: p.sourceType,
        methodLabel: p.methodLabel,
        receiptUrl: p.receiptUrl,
        receiptNumber: p.receiptNumber,
        orderId: p.orderId,
        customer: p.customerId
          ? {
              squareId: p.customerId,
              accountId: c?.accountId ?? null,
              name: c?.name ?? 'Square customer',
              businessId: c?.businessId ?? null,
              businessPath: c?.businessPath ?? null,
            }
          : null,
      };
    };

    if (wantsCsv) {
      return csvResponse(
        `payments-${range.from.slice(0, 10)}-to-${range.to.slice(0, 10)}.csv`,
        toCsv(
          [
            'Date',
            'Customer',
            'Status',
            'Method',
            'Gross',
            'Refunded',
            'Fees',
            'Net',
            'Receipt',
          ],
          filtered.map((p) => {
            const r = toRow(p);
            return [
              r.createdAt,
              r.customer?.name ?? '',
              r.status,
              r.methodLabel,
              dollars(r.grossCents),
              dollars(r.refundCents),
              dollars(r.feeCents),
              dollars(r.netCents),
              r.receiptNumber ?? '',
            ];
          }),
        ),
      );
    }

    const completed = filtered.filter((p) => p.status === 'COMPLETED');
    const gross = completed.reduce((s, p) => s + p.grossCents, 0);
    const byMethod = new Map<string, { cents: number; count: number }>();
    for (const p of completed) {
      const m = byMethod.get(methodFamily(p)) ?? { cents: 0, count: 0 };
      m.cents += p.grossCents - p.refundCents;
      m.count += 1;
      byMethod.set(methodFamily(p), m);
    }

    return NextResponse.json<PaymentsResponse>({
      data: filtered
        .slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)
        .map(toRow),
      meta: {
        total: filtered.length,
        pageSize,
        pageIndex,
        totalPages: Math.ceil(filtered.length / pageSize),
      },
      summary: {
        count: completed.length,
        grossCents: gross,
        refundCents: completed.reduce((s, p) => s + p.refundCents, 0),
        feeCents: completed.reduce((s, p) => s + p.feeCents, 0),
        netCents: completed.reduce((s, p) => s + p.netCents, 0),
        averageCents: completed.length
          ? Math.round(gross / completed.length)
          : 0,
        refundedCount: completed.filter((p) => p.refundCents > 0).length,
        byMethod: Array.from(byMethod, ([m, v]) => ({ method: m, ...v })).sort(
          (a, b) => b.cents - a.cents,
        ),
      },
      facets: {
        statuses: Array.from(new Set(all.map((p) => p.status))).sort(),
        methods: Array.from(new Set(all.map(methodFamily))).sort(),
      },
    });
  } catch (error) {
    console.error(
      'Failed to fetch payments:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch payments' },
      { status: 500 },
    );
  }
}
