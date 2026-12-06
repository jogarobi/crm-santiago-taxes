import { NextResponse } from 'next/server';
import { square } from '@/app/api/clients';
import { apiRequirePermission } from '@/lib/auth-utils';
import {
  loadOrderLines,
  normalizePayment,
  resolveCustomers,
} from '@/lib/server/sales';
import type { PaymentDetail } from '@/lib/types/payment';

/** GET /api/payments/[id] — one Square payment with its order's line items. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await apiRequirePermission({ payment: ['read'] });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      return NextResponse.json(
        { error: 'Invalid payment ID' },
        { status: 400 },
      );
    }

    const res = await square.payments.get({ paymentId: id });
    if (!res.payment)
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    const p = normalizePayment(res.payment);

    const [customers, lines] = await Promise.all([
      resolveCustomers(p.customerId ? [p.customerId] : []),
      p.orderId ? loadOrderLines([p.orderId]) : Promise.resolve(new Map()),
    ]);
    const c = p.customerId ? customers.get(p.customerId) : undefined;

    return NextResponse.json<PaymentDetail>({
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
      note: p.note,
      customer: p.customerId
        ? {
            squareId: p.customerId,
            accountId: c?.accountId ?? null,
            name: c?.name ?? 'Square customer',
          }
        : null,
      lines: (p.orderId && lines.get(p.orderId)) || [],
    });
  } catch (error) {
    console.error(
      'Failed to fetch payment:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to fetch payment' },
      { status: 500 },
    );
  }
}
