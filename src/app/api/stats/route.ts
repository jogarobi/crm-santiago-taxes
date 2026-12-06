import { NextResponse } from 'next/server';
import { apiRequirePermission, hasPermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { parseRange } from '@/lib/server/sales';
import { csvResponse, toCsv } from '@/lib/server/csv';
import type { ActivityStats } from '@/lib/types/activity-stats';

/**
 * Clients created before this date came from the bulk import, so they never
 * count as "new". (Thursday, June 18, 2026.)
 */
const NEW_CLIENTS_START = '2026-06-18T04:00:00.000Z';

const CANCELLED = /CANCELLED|DECLINED/;

function countBy<T>(rows: T[], key: (r: T) => string | null | undefined) {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = key(r);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return Array.from(m, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
}

/**
 * GET /api/stats?from=&to=
 *   Activity report for a range: new clients, appointments by service,
 *   contacts by type, completed tasks, and businesses due for their annual
 *   report this month.
 * GET /api/stats?from=&to=&format=csv&list=newClients|businessesDue
 *   CSV export; needs report:export.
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
    const newFrom =
      range.from > NEW_CLIENTS_START ? range.from : NEW_CLIENTS_START;
    const now = new Date();

    const businessesDue = async () => {
      const { data, error } = await supabaseAdmin
        .from('Businesses')
        .select('id, name, establishedAt, ClientBusiness(clientId)');
      if (error) throw error;
      const month = now.getMonth();
      return (data ?? [])
        .filter((b) => {
          const d = b.establishedAt ? new Date(b.establishedAt) : null;
          return d && !isNaN(d.getTime()) && d.getUTCMonth() === month;
        })
        .map((b) => ({
          id: b.id,
          name: b.name,
          establishedAt: b.establishedAt,
          accountId:
            (b.ClientBusiness as { clientId: number }[] | null)?.[0]
              ?.clientId ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    };

    const list = searchParams.get('list');
    if (searchParams.get('format') === 'csv') {
      if (!(await hasPermission({ report: ['export'] }))) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (list === 'businessesDue') {
        const rows = await businessesDue();
        return csvResponse(
          `businesses-due-${now.toISOString().slice(0, 7)}.csv`,
          toCsv(
            ['Business', 'Established', 'Years in business'],
            rows.map((b) => [
              b.name,
              b.establishedAt?.slice(0, 10) ?? '',
              b.establishedAt
                ? now.getFullYear() - new Date(b.establishedAt).getFullYear()
                : '',
            ]),
          ),
        );
      }
      if (list === 'newClients') {
        const { data, error } = await supabaseAdmin
          .from('Clients')
          .select(
            'id, firstName, lastName, dateOfBirth, ssnLastFour, createdAt, Contacts(contactType, contactValue)',
          )
          .gte('createdAt', newFrom)
          .lte('createdAt', range.to)
          .order('createdAt', { ascending: true })
          .limit(5000);
        if (error) throw error;
        return csvResponse(
          `new-clients-${range.from.slice(0, 10)}-to-${range.to.slice(0, 10)}.csv`,
          toCsv(
            [
              'ID',
              'First name',
              'Last name',
              'Date of birth',
              'SSN (last 4)',
              'Phone',
              'Created on',
            ],
            (data ?? []).map((c) => [
              c.id,
              c.firstName,
              c.lastName,
              c.dateOfBirth ?? '',
              c.ssnLastFour ?? '',
              (
                c.Contacts as
                  { contactType: string; contactValue: string }[] | null
              )?.find((x) => /phone/i.test(x.contactType))?.contactValue ?? '',
              c.createdAt.slice(0, 10),
            ]),
          ),
        );
      }
      return NextResponse.json({ error: 'Unknown list' }, { status: 400 });
    }

    const [clients, businesses, newClients, appts, contacts, tasks, due] =
      await Promise.all([
        supabaseAdmin
          .from('Clients')
          .select('id', { count: 'exact', head: true }),
        supabaseAdmin
          .from('Businesses')
          .select('id', { count: 'exact', head: true }),
        supabaseAdmin
          .from('Clients')
          .select('id', { count: 'exact', head: true })
          .gte('createdAt', newFrom)
          .lte('createdAt', range.to),
        supabaseAdmin
          .from('Appointments')
          .select('service, status, squareId')
          .gte('startAt', range.from)
          .lte('startAt', range.to)
          .limit(10000),
        supabaseAdmin
          .from('Activities')
          .select('typeId')
          .eq('category', 'contact')
          .gte('occurredAt', range.from)
          .lte('occurredAt', range.to)
          .limit(10000),
        supabaseAdmin
          .from('Tasks')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'done')
          .gte('completedAt', range.from)
          .lte('completedAt', range.to),
        businessesDue(),
      ]);
    for (const r of [clients, businesses, newClients, appts, contacts, tasks]) {
      if (r.error) throw r.error;
    }

    // One row per Square booking (the table can hold duplicates per sync).
    const seen = new Set<string>();
    const booked = (appts.data ?? []).filter((a) => {
      if (CANCELLED.test(a.status)) return false;
      if (!a.squareId) return true;
      if (seen.has(a.squareId)) return false;
      seen.add(a.squareId);
      return true;
    });

    const { data: types } = await supabaseAdmin
      .from('ActitityTypes')
      .select('id, name');
    const typeName = new Map((types ?? []).map((t) => [t.id, t.name]));

    return NextResponse.json<ActivityStats>({
      totals: {
        clients: clients.count ?? 0,
        businesses: businesses.count ?? 0,
      },
      newClients: newClients.count ?? 0,
      newClientsCountedFrom: newFrom,
      appointments: booked.length,
      appointmentsByService: countBy(
        booked,
        (a) => a.service?.trim() || 'No service',
      ),
      contacts: contacts.data?.length ?? 0,
      contactsByType: countBy(contacts.data ?? [], (c) =>
        c.typeId !== null ? (typeName.get(c.typeId) ?? 'Other') : 'Other',
      ),
      completedTasks: tasks.count ?? 0,
      businessesDue: due,
    });
  } catch (error) {
    console.error(
      'Error fetching stats:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to fetch stats' },
      { status: 500 },
    );
  }
}
