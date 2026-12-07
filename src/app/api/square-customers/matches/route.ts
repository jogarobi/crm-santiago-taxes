import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { formatPhoneNumber } from '@/lib/utils/phone';

const STATUSES = ['linked', 'ambiguous', 'dismissed', 'unlinked'] as const;
type Status = (typeof STATUSES)[number];

/**
 * GET /api/square-customers/matches?status=linked|ambiguous|dismissed|unlinked&page=&pageSize=
 * Owner only. Match-job rows with the linked client or the candidate
 * clients (name, phone, email), plus counts per status.
 */
export async function GET(request: Request) {
  const auth = await apiRequirePermission({ client: ['read'] });
  if (!auth.ok) return auth.response;
  if (auth.role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const status = (searchParams.get('status') ?? 'ambiguous') as Status;
  if (!STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }
  const page = Math.max(parseInt(searchParams.get('page') || '0') || 0, 0);
  const pageSize = Math.min(
    Math.max(parseInt(searchParams.get('pageSize') || '25') || 25, 1),
    100,
  );

  try {
    const [list, ...counts] = await Promise.all([
      supabaseAdmin
        .from('SquareCustomerMatches')
        .select('*', { count: 'exact' })
        .eq('status', status)
        .order('id')
        .range(page * pageSize, page * pageSize + pageSize - 1),
      ...STATUSES.map((s) =>
        supabaseAdmin
          .from('SquareCustomerMatches')
          .select('id', { count: 'exact', head: true })
          .eq('status', s),
      ),
    ]);
    if (list.error) throw list.error;

    const rows = list.data ?? [];
    const clientIds = Array.from(
      new Set(
        rows.flatMap((r) => [
          ...(r.clientId ? [r.clientId] : []),
          ...(r.candidateClientIds ?? []),
        ]),
      ),
    );

    const clients = new Map<
      number,
      {
        id: number;
        name: string;
        phone: string | null;
        email: string | null;
        squareId: string | null;
      }
    >();
    if (clientIds.length > 0) {
      const { data, error } = await supabaseAdmin
        .from('Clients')
        .select(
          'id, firstName, lastName, squareId, Contacts(contactType, contactValue)',
        )
        .in('id', clientIds);
      if (error) throw error;
      for (const c of data ?? []) {
        const contacts = c.Contacts ?? [];
        const phone = contacts.find((x) =>
          x.contactType.toLowerCase().includes('phone'),
        );
        const email = contacts.find((x) =>
          x.contactType.toLowerCase().includes('email'),
        );
        clients.set(c.id, {
          id: c.id,
          name: `${c.firstName} ${c.lastName}`.trim(),
          phone: phone ? formatPhoneNumber(phone.contactValue) : null,
          email: email?.contactValue ?? null,
          squareId: c.squareId,
        });
      }
    }

    const businessIds = rows
      .map((r) => r.businessId)
      .filter((id): id is number => id !== null);
    const businesses = new Map<
      number,
      { id: number; name: string; path: string }
    >();
    if (businessIds.length > 0) {
      const { data, error } = await supabaseAdmin
        .from('Businesses')
        .select('id, name, ClientBusiness(clientId)')
        .in('id', businessIds);
      if (error) throw error;
      for (const b of data ?? []) {
        const owner = b.ClientBusiness?.[0]?.clientId;
        businesses.set(b.id, {
          id: b.id,
          name: b.name,
          path: owner ? `/clients/${owner}/businesses/${b.id}` : '/businesses',
        });
      }
    }

    return NextResponse.json({
      success: true,
      total: list.count ?? 0,
      counts: Object.fromEntries(
        STATUSES.map((s, i) => [s, counts[i].count ?? 0]),
      ),
      matches: rows.map((r) => ({
        id: r.id,
        squareCustomerId: r.squareCustomerId,
        squareName: r.squareName,
        squarePhone: r.squarePhone ? formatPhoneNumber(r.squarePhone) : null,
        squareEmail: r.squareEmail,
        status: r.status,
        matchedOn: r.matchedOn,
        decidedAt: r.decidedAt,
        client: r.clientId ? (clients.get(r.clientId) ?? null) : null,
        business: r.businessId ? (businesses.get(r.businessId) ?? null) : null,
        candidates: (r.candidateClientIds ?? [])
          .map((id) => clients.get(id))
          .filter(Boolean),
      })),
    });
  } catch (error) {
    console.error(
      'Error listing Square matches:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to load matches' },
      { status: 500 },
    );
  }
}
