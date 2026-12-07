import { NextResponse } from 'next/server';
import { apiRequirePermission, hasPermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sumSquarePayments } from '@/lib/server/square-payments';
import { newClientsFrom } from '@/lib/server/new-clients';
import type {
  AgendaItem,
  DayStats,
  DayVisit,
  PeriodCollected,
} from '@/lib/types/dashboard';

/** Up to a year (the home card's Year view), with slack for DST and leap days. */
const MAX_RANGE_MS = 367 * 24 * 60 * 60 * 1000;

type Person = { firstName: string; lastName: string } | null;
const fullName = (p: Person) =>
  p ? `${p.firstName} ${p.lastName}`.trim() : null;

function countBy(values: (string | null)[]) {
  const m = new Map<string, number>();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return Array.from(m, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
}

/**
 * GET /api/dashboard/day?from=<ISO>&to=<ISO>
 *
 * One period on the home screen (a day, week, month or year): tiles, agenda,
 * and who was seen (one row per client, from history entries and
 * appointments in the period). The browser sends its local period's start
 * and end; the range is capped at a year. `payments=0` skips the Square
 * total, and `only=collected` returns just that total.
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ client: ['read'] });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    if (!from || !to || isNaN(Date.parse(from)) || isNaN(Date.parse(to))) {
      return NextResponse.json(
        { error: 'from and to are required ISO dates' },
        { status: 400 },
      );
    }
    const fromIso = new Date(from).toISOString();
    const toIso = new Date(to).toISOString();
    const span = Date.parse(toIso) - Date.parse(fromIso);
    if (span <= 0 || span > MAX_RANGE_MS) {
      return NextResponse.json(
        { error: 'Range must be at most a year' },
        { status: 400 },
      );
    }

    // ?only=collected returns just the Square total. Paging a year of Square
    // payments takes seconds, so the home card loads it separately.
    if (searchParams.get('only') === 'collected') {
      const canSeePayments = await hasPermission({ payment: ['read'] });
      const payments = canSeePayments
        ? await sumSquarePayments(fromIso, toIso)
        : null;
      return NextResponse.json<PeriodCollected>({
        canSeePayments,
        collected: payments
          ? {
              cents: payments.collected,
              currency: payments.currency,
              payments: payments.payments,
            }
          : null,
      });
    }
    const withPayments = searchParams.get('payments') !== '0';

    const [acts, appts, closed, staff, created] = await Promise.all([
      supabaseAdmin
        .from('Activities')
        .select(
          'clientId, occurredAt, caseId, entity, entityId, Staff(firstName, lastName), Clients(firstName, lastName, createdAt)',
        )
        .gte('occurredAt', fromIso)
        .lte('occurredAt', toIso)
        .neq('category', 'system')
        .not('clientId', 'is', null)
        .order('occurredAt', { ascending: true })
        .limit(20000),
      supabaseAdmin
        .from('Appointments')
        .select(
          'id, squareId, startAt, clientId, accountName, service, staffId, status, Clients(createdAt)',
        )
        .gte('startAt', fromIso)
        .lte('startAt', toIso)
        .not('status', 'ilike', 'CANCELLED%')
        .order('startAt', { ascending: true })
        .limit(10000),
      supabaseAdmin
        .from('Tasks')
        .select('id', { count: 'exact', head: true })
        .not('serviceId', 'is', null)
        .is('parentTaskId', null)
        .gte('completedAt', fromIso)
        .lte('completedAt', toIso),
      supabaseAdmin.from('Staff').select('id, firstName, lastName'),
      // Every client created in the period, visit or not (imports excluded).
      supabaseAdmin
        .from('Clients')
        .select('id', { count: 'exact', head: true })
        .gte('createdAt', newClientsFrom(fromIso))
        .lte('createdAt', toIso),
    ]);
    for (const r of [acts, appts, closed, staff, created])
      if (r.error) throw r.error;

    const staffName = new Map(
      (staff.data ?? []).map((s) => [s.id, fullName(s)]),
    );

    // Service work items (service, stage, finished) touched in the period.
    const caseIds = Array.from(
      new Set(
        (acts.data ?? [])
          .filter((a) => a.entity === 'task' && a.entityId !== null)
          .map((a) => a.entityId as number),
      ),
    );
    const cases = new Map<
      number,
      { service: string | null; stage: string | null; closedToday: boolean }
    >();
    if (caseIds.length) {
      const { data, error } = await supabaseAdmin
        .from('Tasks')
        .select(
          'id, completedAt, Services!Tasks_serviceId_fkey(name), ServiceStages!Tasks_stageId_fkey(name)',
        )
        .in('id', caseIds)
        .not('serviceId', 'is', null);
      if (error) throw error;
      for (const c of data ?? []) {
        cases.set(c.id, {
          service: (c.Services as { name: string | null } | null)?.name ?? null,
          stage: (c.ServiceStages as { name: string } | null)?.name ?? null,
          closedToday:
            !!c.completedAt &&
            c.completedAt >= fromIso &&
            c.completedAt <= toIso,
        });
      }
    }

    // Service names for contact entries linked to a service.
    const serviceIds = Array.from(
      new Set(
        (acts.data ?? [])
          .filter((a) => a.entity === 'service' && a.entityId !== null)
          .map((a) => a.entityId as number),
      ),
    );
    const serviceName = new Map<number, string | null>();
    if (serviceIds.length) {
      const { data } = await supabaseAdmin
        .from('Services')
        .select('id, name')
        .in('id', serviceIds);
      for (const s of data ?? []) serviceName.set(s.id, s.name);
    }

    const newFromIso = newClientsFrom(fromIso);
    const isNew = (createdAt: string | undefined) =>
      !!createdAt && createdAt >= newFromIso && createdAt <= toIso;

    const visits = new Map<number, DayVisit>();
    for (const a of acts.data ?? []) {
      const clientId = a.clientId as number;
      const client = a.Clients as (Person & { createdAt: string }) | null;
      const c =
        a.entity === 'task' && a.entityId !== null
          ? cases.get(a.entityId)
          : undefined;
      const existing = visits.get(clientId);
      const service =
        c?.service ??
        (a.entity === 'service' && a.entityId !== null
          ? (serviceName.get(a.entityId) ?? null)
          : null);
      if (!existing) {
        visits.set(clientId, {
          accountId: clientId,
          accountName: fullName(client) ?? `Client #${clientId}`,
          time: a.occurredAt,
          isNewClient: isNew(client?.createdAt),
          service,
          staffName: fullName(a.Staff as Person),
          caseId: a.caseId,
          statusKind: c ? (c.closedToday ? 'finished' : 'stage') : 'contact',
          statusLabel: c && !c.closedToday ? c.stage : null,
        });
      } else {
        // Later entries can fill in a case, service or staff member.
        if (!existing.service && service) existing.service = service;
        if (!existing.staffName)
          existing.staffName = fullName(a.Staff as Person);
        if (c && (existing.statusKind === 'contact' || c.closedToday)) {
          existing.caseId = a.caseId;
          existing.service = c.service ?? existing.service;
          existing.statusKind = c.closedToday ? 'finished' : 'stage';
          existing.statusLabel = c.closedToday ? null : c.stage;
        }
      }
    }

    const agenda: AgendaItem[] = [];
    const seenSquare = new Set<string>();
    for (const ap of appts.data ?? []) {
      if (ap.squareId) {
        if (seenSquare.has(ap.squareId)) continue;
        seenSquare.add(ap.squareId);
      }
      agenda.push({
        id: String(ap.id),
        startAt: ap.startAt,
        accountId: ap.clientId,
        accountName: ap.accountName || 'Walk-in',
        service: ap.service || null,
        staffName: staffName.get(ap.staffId) ?? null,
        status: ap.status,
      });
      // Declined and no-show bookings stay on the agenda but aren't visits.
      const didNotHappen = ap.status === 'DECLINED' || ap.status === 'NO_SHOW';
      if (ap.clientId !== null && !didNotHappen && !visits.has(ap.clientId)) {
        visits.set(ap.clientId, {
          accountId: ap.clientId,
          accountName: ap.accountName || `Client #${ap.clientId}`,
          time: ap.startAt,
          isNewClient: isNew(
            (ap.Clients as { createdAt: string } | null)?.createdAt,
          ),
          service: ap.service || null,
          staffName: staffName.get(ap.staffId) ?? null,
          caseId: null,
          statusKind: 'appointment',
          statusLabel: null,
        });
      }
    }

    const rows = Array.from(visits.values()).sort((a, b) =>
      a.time.localeCompare(b.time),
    );
    const canSeePayments = await hasPermission({ payment: ['read'] });
    const payments =
      canSeePayments && withPayments
        ? await sumSquarePayments(fromIso, toIso)
        : null;

    return NextResponse.json<DayStats>({
      peopleServed: rows.filter(
        (r) =>
          r.statusKind !== 'appointment' || r.time <= new Date().toISOString(),
      ).length,
      newClients: created.count ?? 0,
      servicesFinished: closed.count ?? 0,
      collected: payments
        ? {
            cents: payments.collected,
            currency: payments.currency,
            payments: payments.payments,
          }
        : null,
      canSeePayments,
      agenda,
      visits: rows,
      byService: countBy(rows.map((r) => r.service)),
      byStaff: countBy(rows.map((r) => r.staffName)),
    });
  } catch (error) {
    console.error(
      'Error fetching day stats:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch day stats' },
      { status: 500 },
    );
  }
}
