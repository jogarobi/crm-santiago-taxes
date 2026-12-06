import { NextResponse } from 'next/server';
import { square } from '@/app/api/clients';
import { apiRequirePermission, hasPermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { AccountSummary } from '@/lib/types/account-summary';

function fullName(
  s: { firstName: string; lastName: string } | null,
): string | null {
  return s ? `${s.firstName} ${s.lastName}`.trim() : null;
}

async function lastSquarePayment(
  squareCustomerId: string,
): Promise<AccountSummary['lastPayment']> {
  const locationId = process.env.SQUARE_LOCATION_ID;
  if (!locationId) return null;
  try {
    const res = await square.orders.search({
      locationIds: [locationId],
      query: {
        filter: {
          stateFilter: { states: ['COMPLETED'] },
          customerFilter: { customerIds: [squareCustomerId] },
        },
        sort: { sortField: 'CLOSED_AT', sortOrder: 'DESC' },
      },
      limit: 1,
    });
    const order = res.orders?.[0];
    if (!order?.totalMoney?.amount || !order.closedAt) return null;
    return {
      amountCents: Number(order.totalMoney.amount),
      currency: order.totalMoney.currency ?? 'USD',
      at: order.closedAt,
    };
  } catch (error) {
    console.error(
      'Square order lookup failed:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return null;
  }
}

/**
 * GET /api/accounts/[id]/summary
 *
 * Data for the client profile's summary header: who is working on the client,
 * the next appointment, the last contact and the last Square payment.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await apiRequirePermission({ client: ['read'] });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const accountId = parseInt(id);
    if (isNaN(accountId)) {
      return NextResponse.json(
        { error: 'Invalid account ID' },
        { status: 400 },
      );
    }

    const [client, tasks, appointment, lastContact] = await Promise.all([
      supabaseAdmin
        .from('Clients')
        .select('squareId')
        .eq('id', accountId)
        .maybeSingle(),
      supabaseAdmin
        .from('Tasks')
        .select('staffId, Staff!tasks_staffid_fkey(firstName, lastName)')
        .eq('clientId', accountId)
        .neq('status', 'done'),
      supabaseAdmin
        .from('Appointments')
        .select('startAt, service, staffId')
        .eq('clientId', accountId)
        .in('status', ['ACCEPTED', 'PENDING'])
        .gte('startAt', new Date().toISOString())
        .order('startAt', { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabaseAdmin
        .from('Activities')
        .select('occurredAt')
        .eq('clientId', accountId)
        .in('category', ['contact', 'appointment'])
        .order('occurredAt', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    for (const r of [client, tasks, appointment, lastContact]) {
      if (r.error) throw r.error;
    }
    if (!client.data) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    const byStaff = new Map<number, { name: string; count: number }>();
    for (const t of tasks.data ?? []) {
      const name = fullName(
        t.Staff as { firstName: string; lastName: string } | null,
      );
      if (!name) continue;
      const entry = byStaff.get(t.staffId) ?? { name, count: 0 };
      entry.count += 1;
      byStaff.set(t.staffId, entry);
    }

    let appointmentStaff: string | null = null;
    if (appointment.data?.staffId) {
      const { data: staff } = await supabaseAdmin
        .from('Staff')
        .select('firstName, lastName')
        .eq('id', appointment.data.staffId)
        .maybeSingle();
      appointmentStaff = fullName(staff);
    }

    const canSeePayments = await hasPermission({ payment: ['read'] });
    const lastPayment =
      canSeePayments && client.data.squareId
        ? await lastSquarePayment(client.data.squareId)
        : null;

    return NextResponse.json<AccountSummary>({
      openTasks: tasks.data?.length ?? 0,
      workingOn: Array.from(byStaff.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .map(([staffId, v]) => ({ staffId, name: v.name })),
      nextAppointment: appointment.data
        ? {
            startAt: appointment.data.startAt,
            service: appointment.data.service || null,
            staffName: appointmentStaff,
          }
        : null,
      lastContactAt: lastContact.data?.occurredAt ?? null,
      lastPayment,
    });
  } catch (error) {
    console.error(
      'Error fetching account summary:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch account summary' },
      { status: 500 },
    );
  }
}
