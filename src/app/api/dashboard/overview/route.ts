import { NextResponse } from 'next/server';
import { apiRequirePermission, hasPermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sumSquarePayments } from '@/lib/server/square-payments';
import type { DashboardOverview } from '@/lib/types/dashboard';

/** Services whose cases count as "returns in progress". */
const RETURN_SERVICE = /tax|itin/i;

function iso(value: string | null): string | null {
  return value && !isNaN(Date.parse(value))
    ? new Date(value).toISOString()
    : null;
}

/**
 * GET /api/dashboard/overview?dayFrom=&dayTo=&monthFrom=
 * The browser sends its local today and start of month.
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ client: ['read'] });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const dayFrom = iso(searchParams.get('dayFrom'));
    const dayTo = iso(searchParams.get('dayTo'));
    const monthFrom = iso(searchParams.get('monthFrom'));
    if (!dayFrom || !dayTo || !monthFrom) {
      return NextResponse.json(
        { error: 'dayFrom, dayTo and monthFrom are required ISO dates' },
        { status: 400 },
      );
    }

    const { data: services, error: servicesError } = await supabaseAdmin
      .from('Services')
      .select('id, name');
    if (servicesError) throw servicesError;
    const returnServiceIds = (services ?? [])
      .filter((s) => s.name && RETURN_SERVICE.test(s.name))
      .map((s) => s.id);

    const [total, newThisMonth, appts, returns] = await Promise.all([
      supabaseAdmin
        .from('Clients')
        .select('id', { count: 'exact', head: true }),
      supabaseAdmin
        .from('Clients')
        .select('id', { count: 'exact', head: true })
        .gte('createdAt', monthFrom),
      supabaseAdmin
        .from('Appointments')
        .select('status')
        .gte('startAt', dayFrom)
        .lte('startAt', dayTo)
        .not('status', 'ilike', 'CANCELLED%'),
      returnServiceIds.length
        ? supabaseAdmin
            .from('Cases')
            .select('id, ServiceStages(name)')
            .in('serviceId', returnServiceIds)
            .is('closedAt', null)
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const r of [total, newThisMonth, appts, returns])
      if (r.error) throw r.error;

    const openReturns = (returns.data ?? []) as {
      ServiceStages: { name: string } | null;
    }[];
    const canSeePayments = await hasPermission({ payment: ['read'] });
    const payments = canSeePayments
      ? await sumSquarePayments(monthFrom, new Date().toISOString())
      : null;

    return NextResponse.json<DashboardOverview>({
      clients: {
        total: total.count ?? 0,
        newThisMonth: newThisMonth.count ?? 0,
      },
      appointmentsToday: {
        total: appts.data?.length ?? 0,
        unconfirmed: (appts.data ?? []).filter((a) => a.status === 'PENDING')
          .length,
      },
      returns: {
        inProgress: openReturns.length,
        waitingDocs: openReturns.filter((c) =>
          /doc/i.test(c.ServiceStages?.name ?? ''),
        ).length,
      },
      collectedMonth: payments
        ? {
            collected: {
              cents: payments.collected,
              currency: payments.currency,
            },
            pending: { cents: payments.pending, currency: payments.currency },
          }
        : null,
      canSeePayments,
    });
  } catch (error) {
    console.error(
      'Error fetching dashboard overview:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch overview' },
      { status: 500 },
    );
  }
}
