import { NextResponse } from 'next/server';
import { apiRequirePermission, hasPermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sumSquarePayments } from '@/lib/server/square-payments';
import type { MonthContext } from '@/lib/types/dashboard';

/** Services whose cases count as "returns in progress". */
const RETURN_SERVICE = /tax|itin/i;

function iso(value: string | null): string | null {
  return value && !isNaN(Date.parse(value))
    ? new Date(value).toISOString()
    : null;
}

/**
 * GET /api/dashboard/overview?monthFrom=&monthTo=
 *
 * Month-to-date context for the home screen's day card. The browser sends
 * the start of the selected day's month and the end of that month or now,
 * whichever is earlier.
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ client: ['read'] });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const monthFrom = iso(searchParams.get('monthFrom'));
    const monthTo = iso(searchParams.get('monthTo'));
    if (!monthFrom || !monthTo || monthTo <= monthFrom) {
      return NextResponse.json(
        { error: 'monthFrom and monthTo are required ISO dates' },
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

    const [total, newInMonth, served, returns] = await Promise.all([
      supabaseAdmin
        .from('Clients')
        .select('id', { count: 'exact', head: true }),
      supabaseAdmin
        .from('Clients')
        .select('id', { count: 'exact', head: true })
        .gte('createdAt', monthFrom)
        .lte('createdAt', monthTo),
      supabaseAdmin
        .from('Activities')
        .select('clientId')
        .gte('occurredAt', monthFrom)
        .lte('occurredAt', monthTo)
        .neq('category', 'system')
        .not('clientId', 'is', null)
        .limit(10000),
      returnServiceIds.length
        ? supabaseAdmin
            .from('Tasks')
            .select('id, ServiceStages!Tasks_stageId_fkey(name)')
            .in('serviceId', returnServiceIds)
            .is('completedAt', null)
            .is('parentTaskId', null)
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const r of [total, newInMonth, served, returns])
      if (r.error) throw r.error;

    const openReturns = (returns.data ?? []) as {
      ServiceStages: { name: string } | null;
    }[];
    const canSeePayments = await hasPermission({ payment: ['read'] });
    const payments = canSeePayments
      ? await sumSquarePayments(monthFrom, monthTo)
      : null;

    return NextResponse.json<MonthContext>({
      clients: { total: total.count ?? 0, newInMonth: newInMonth.count ?? 0 },
      servedInMonth: new Set((served.data ?? []).map((r) => r.clientId)).size,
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
      'Error fetching month context:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch month context' },
      { status: 500 },
    );
  }
}
