import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { monthsBehind } from '@/lib/bookkeeping';
import type { BookkeepingRow } from '@/lib/types/bookkeeping';

/**
 * GET /api/bookkeeping — businesses with an open Bookkeeping case, most
 * months behind first (never reconciled at the top).
 */
export async function GET() {
  try {
    const auth = await apiRequirePermission({
      case: ['read'],
      business: ['read'],
    });
    if (!auth.ok) return auth.response;

    const { data: services, error: servicesError } = await supabaseAdmin
      .from('Services')
      .select('id')
      .ilike('name', '%bookkeeping%');
    if (servicesError) throw servicesError;
    const serviceIds = (services ?? []).map((s) => s.id);
    if (serviceIds.length === 0) return NextResponse.json({ rows: [] });

    const { data: cases, error } = await supabaseAdmin
      .from('Tasks')
      .select(
        'id, businessId, Businesses(name, reconciledThrough, ClientBusiness(clientId)), Staff!tasks_staffid_fkey(firstName, lastName), ServiceStages!Tasks_stageId_fkey(name)',
      )
      .in('serviceId', serviceIds)
      .is('completedAt', null)
      .is('parentTaskId', null)
      .not('businessId', 'is', null);
    if (error) throw error;

    const businessIds = Array.from(
      new Set((cases ?? []).map((c) => c.businessId as number)),
    );
    const lastActivity = new Map<number, string>();
    // One small query per business: the board lists a handful of businesses,
    // and a shared LIMIT could miss quiet ones.
    const latest = await Promise.all(
      businessIds.map((id) =>
        supabaseAdmin
          .from('Activities')
          .select('occurredAt')
          .eq('businessId', id)
          .order('occurredAt', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ),
    );
    latest.forEach((r, i) => {
      if (r.error) throw r.error;
      if (r.data) lastActivity.set(businessIds[i], r.data.occurredAt);
    });

    const rows: BookkeepingRow[] = (cases ?? []).map((c) => {
      const b = c.Businesses as {
        name: string;
        reconciledThrough: string | null;
        ClientBusiness: { clientId: number }[] | null;
      } | null;
      const staff = c.Staff as { firstName: string; lastName: string } | null;
      const businessId = c.businessId as number;
      return {
        taskId: c.id,
        businessId,
        businessName: b?.name ?? `Business #${businessId}`,
        accountId: b?.ClientBusiness?.[0]?.clientId ?? null,
        staffName: staff ? `${staff.firstName} ${staff.lastName}`.trim() : null,
        stageName: (c.ServiceStages as { name: string } | null)?.name ?? null,
        reconciledThrough: b?.reconciledThrough ?? null,
        monthsBehind: monthsBehind(b?.reconciledThrough ?? null),
        lastActivityAt: lastActivity.get(businessId) ?? null,
      };
    });

    rows.sort((a, b) => {
      const ab = a.monthsBehind ?? Number.POSITIVE_INFINITY;
      const bb = b.monthsBehind ?? Number.POSITIVE_INFINITY;
      return bb - ab || a.businessName.localeCompare(b.businessName);
    });

    return NextResponse.json({ rows });
  } catch (error) {
    console.error(
      'Error fetching bookkeeping board:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to load bookkeeping board' },
      { status: 500 },
    );
  }
}
