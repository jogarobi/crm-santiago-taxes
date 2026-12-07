import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type {
  SearchBusinessResult,
  SearchClientResult,
  SearchResponse,
} from '@/lib/types/search';

const MAX_PER_GROUP = 8;

function countBy(ids: (number | null)[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const id of ids) {
    if (id === null) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/**
 * Global search for the Ctrl+K palette. Matching and ranking happen in the
 * `search_crm` Postgres function (name, SSN last 4, phone digits, email,
 * business name, EIN). This route adds a one-line status for each result.
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({
      client: ['read'],
      business: ['read'],
    });
    if (!auth.ok) return auth.response;

    const q = (new URL(request.url).searchParams.get('q') ?? '').trim();
    if (q.length < 2) {
      return NextResponse.json<SearchResponse>({ clients: [], businesses: [] });
    }

    const { data: hits, error } = await supabaseAdmin.rpc('search_crm', {
      q: q.slice(0, 100),
      max_results: MAX_PER_GROUP,
    });
    if (error) throw error;

    const clientHits = (hits ?? []).filter((h) => h.kind === 'client');
    const businessHits = (hits ?? []).filter((h) => h.kind === 'business');
    const clientIds = clientHits.map((h) => h.id);
    const businessIds = businessHits.map((h) => h.id);

    const [clientTasks, businessTasks, appointments] = await Promise.all([
      clientIds.length
        ? supabaseAdmin
            .from('Tasks')
            .select('clientId')
            .in('clientId', clientIds)
            .neq('status', 'done')
        : Promise.resolve({ data: [], error: null }),
      businessIds.length
        ? supabaseAdmin
            .from('Tasks')
            .select('businessId')
            .in('businessId', businessIds)
            .neq('status', 'done')
        : Promise.resolve({ data: [], error: null }),
      clientIds.length
        ? supabaseAdmin
            .from('Appointments')
            .select('clientId, startAt')
            .in('clientId', clientIds)
            .eq('status', 'ACCEPTED')
            .gte('startAt', new Date().toISOString())
            .order('startAt', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
    ]);
    const { data: openCaseRows, error: casesError } =
      clientIds.length || businessIds.length
        ? await supabaseAdmin
            .from('Tasks')
            .select('clientId, businessId, Services!Tasks_serviceId_fkey(name)')
            .not('serviceId', 'is', null)
            .is('completedAt', null)
            .or(
              [
                clientIds.length && `clientId.in.(${clientIds.join(',')})`,
                businessIds.length &&
                  `businessId.in.(${businessIds.join(',')})`,
              ]
                .filter(Boolean)
                .join(','),
            )
        : { data: [], error: null };
    if (casesError) throw casesError;
    const casesFor = (key: 'clientId' | 'businessId', id: number) =>
      (openCaseRows ?? [])
        .filter((c) => c[key] === id)
        .map((c) => (c.Services as { name: string | null } | null)?.name)
        .filter((n): n is string => !!n);

    if (clientTasks.error) throw clientTasks.error;
    if (businessTasks.error) throw businessTasks.error;
    if (appointments.error) throw appointments.error;

    const openByClient = countBy(
      (clientTasks.data ?? []).map((t) => t.clientId),
    );
    const openByBusiness = countBy(
      (businessTasks.data ?? []).map((t) => t.businessId),
    );
    const nextAppointment = new Map<number, string>();
    for (const a of appointments.data ?? []) {
      if (a.clientId !== null && !nextAppointment.has(a.clientId)) {
        nextAppointment.set(a.clientId, a.startAt);
      }
    }

    const clients: SearchClientResult[] = clientHits.map((h) => ({
      id: h.id,
      name: h.name,
      ssnLastFour: h.detail || null,
      flag: h.flag || null,
      phone: h.phone || null,
      email: h.email || null,
      openTasks: openByClient.get(h.id) ?? 0,
      nextAppointmentAt: nextAppointment.get(h.id) ?? null,
      openCases: casesFor('clientId', h.id),
    }));

    const businesses: SearchBusinessResult[] = businessHits.map((h) => ({
      id: h.id,
      name: h.name,
      einLastFour: h.detail || null,
      accountId: h.client_id ?? null,
      openTasks: openByBusiness.get(h.id) ?? 0,
      openCases: casesFor('businessId', h.id),
    }));

    return NextResponse.json<SearchResponse>({ clients, businesses });
  } catch (error) {
    // Never log the query or results: they can contain SSN digits and PII.
    console.error(
      'Error running search:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
