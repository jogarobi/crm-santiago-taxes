import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  HISTORY_CATEGORIES,
  type HistoryCategory,
  type HistoryEntry,
  type HistoryPage,
} from '@/lib/types/history';

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

type Cursor = { at: string; id: number };

function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify([c.at, c.id])).toString('base64url');
}

function decodeCursor(raw: string): Cursor | null {
  try {
    const [at, id] = JSON.parse(Buffer.from(raw, 'base64url').toString());
    if (typeof at !== 'string' || !Number.isInteger(id)) return null;
    // Keep the timestamp exactly as Postgres returned it: re-serializing via
    // Date would drop microseconds and break the (occurredAt, id) keyset.
    if (!/^[\d\-T:.+ Z]+$/.test(at) || isNaN(Date.parse(at))) return null;
    return { at, id };
  } catch {
    return null;
  }
}

/**
 * GET /api/history?accountId=|businessId=|taskId=|id=&from=&to=&category=&cursor=&limit=
 *   &includeBusinesses=true (with accountId: also the client's businesses)
 *
 * `category` takes one category or a comma-separated list ("contact,note").
 *
 * Unified history for a client or a business, newest first, with keyset
 * pagination on (occurredAt, id). With `from` and `to` (ISO timestamps) and
 * no other scope it is the whole office's history for that window, as on
 * the home page's day view. With `id` it returns that one entry (used to open
 * a note or touchpoint linked from chat).
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({
      client: ['read'],
      note: ['read'],
    });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get('accountId');
    const businessId = searchParams.get('businessId');
    const taskId = searchParams.get('taskId');
    const entryId = searchParams.get('id');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const categories = (searchParams.get('category') ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const includeBusinesses = searchParams.get('includeBusinesses') === 'true';
    const rawCursor = searchParams.get('cursor');
    const limit = Math.min(
      Math.max(parseInt(searchParams.get('limit') || '') || DEFAULT_LIMIT, 1),
      MAX_LIMIT,
    );

    const hasWindow = !!from && !!to;
    if (!accountId && !businessId && !taskId && !entryId && !hasWindow) {
      return NextResponse.json(
        {
          error:
            'One of accountId, businessId, taskId, id or from and to is required',
        },
        { status: 400 },
      );
    }
    if ((from && isNaN(Date.parse(from))) || (to && isNaN(Date.parse(to)))) {
      return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
    }
    if (
      categories.some(
        (c) => !HISTORY_CATEGORIES.includes(c as HistoryCategory),
      )
    ) {
      return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    let query = supabaseAdmin
      .from('Activities')
      .select(
        'id, clientId, businessId, category, title, body, entity, entityId, typeId, staffId, occurredAt, createdAt, fromStatus, toStatus, Staff(firstName, lastName), Clients(firstName, lastName), Businesses(name, ClientBusiness(clientId))',
      );

    if (accountId) {
      const id = parseInt(accountId);
      if (isNaN(id)) {
        return NextResponse.json(
          { error: 'Invalid account ID' },
          { status: 400 },
        );
      }
      if (includeBusinesses) {
        const { data: links, error: linkError } = await supabaseAdmin
          .from('ClientBusiness')
          .select('businessId')
          .eq('clientId', id);
        if (linkError) throw linkError;
        const ids = (links ?? []).map((l) => l.businessId);
        query = ids.length
          ? query.or(`clientId.eq.${id},businessId.in.(${ids.join(',')})`)
          : query.eq('clientId', id);
      } else {
        query = query.eq('clientId', id);
      }
    }
    if (businessId) {
      const id = parseInt(businessId);
      if (isNaN(id)) {
        return NextResponse.json(
          { error: 'Invalid business ID' },
          { status: 400 },
        );
      }
      query = query.eq('businessId', id);
    }
    if (taskId) {
      const id = parseInt(taskId);
      if (isNaN(id)) {
        return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
      }
      query = query.eq('entity', 'task').eq('entityId', id);
    }
    if (entryId) {
      const id = Number(entryId);
      if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
      }
      query = query.eq('id', id);
    }
    if (categories.length === 1) query = query.eq('category', categories[0]);
    else if (categories.length > 1) query = query.in('category', categories);
    if (from) query = query.gte('occurredAt', new Date(from).toISOString());
    if (to) query = query.lte('occurredAt', new Date(to).toISOString());

    if (rawCursor) {
      const cursor = decodeCursor(rawCursor);
      if (!cursor) {
        return NextResponse.json({ error: 'Invalid cursor' }, { status: 400 });
      }
      query = query.or(
        `occurredAt.lt."${cursor.at}",and(occurredAt.eq."${cursor.at}",id.lt.${cursor.id})`,
      );
    }

    const { data, error } = await query
      .order('occurredAt', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit + 1);
    if (error) throw error;

    const page = (data ?? []).slice(0, limit);
    const hasMore = (data ?? []).length > limit;

    const rows = page;

    // Activity types and services have no FK to embed; resolve them in bulk.
    const typeIds = Array.from(
      new Set(
        rows.map((r) => r.typeId).filter((id): id is number => id !== null),
      ),
    );
    const serviceIds = Array.from(
      new Set(
        rows
          .filter((r) => r.entity === 'service' && r.entityId !== null)
          .map((r) => r.entityId as number),
      ),
    );
    const [types, services] = await Promise.all([
      typeIds.length
        ? supabaseAdmin
            .from('ActitityTypes')
            .select('id, name, icon')
            .in('id', typeIds)
        : Promise.resolve({ data: [], error: null }),
      serviceIds.length
        ? supabaseAdmin.from('Services').select('id, name').in('id', serviceIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (types.error) throw types.error;
    if (services.error) throw services.error;

    const typeMap = new Map((types.data ?? []).map((t) => [t.id, t]));
    const serviceMap = new Map(
      (services.data ?? []).map((s) => [s.id, s.name]),
    );

    const entries: HistoryEntry[] = rows.map((r) => {
      const staff = r.Staff as { firstName: string; lastName: string } | null;
      const type = r.typeId !== null ? typeMap.get(r.typeId) : undefined;
      const client = r.Clients as {
        firstName: string;
        lastName: string;
      } | null;
      const business = r.Businesses as {
        name: string;
        ClientBusiness: { clientId: number }[] | null;
      } | null;
      const businessOwner =
        r.clientId ?? business?.ClientBusiness?.[0]?.clientId;
      return {
        id: r.id,
        accountId: r.clientId,
        businessId: r.businessId,
        partyName:
          business?.name ??
          (client ? `${client.firstName} ${client.lastName}`.trim() : null),
        partyHref:
          r.businessId !== null
            ? businessOwner
              ? `/clients/${businessOwner}/businesses/${r.businessId}`
              : null
            : r.clientId !== null
              ? `/clients/${r.clientId}`
              : null,
        fromStatus: r.fromStatus,
        toStatus: r.toStatus,
        category: r.category as HistoryCategory,
        title: r.title,
        body: r.body,
        entity: r.entity,
        entityId: r.entityId,
        typeName: type?.name ?? null,
        typeIcon: type?.icon ?? null,
        serviceName:
          r.entity === 'service' && r.entityId !== null
            ? (serviceMap.get(r.entityId) ?? null)
            : null,
        staffId: r.staffId,
        staffName: staff ? `${staff.firstName} ${staff.lastName}`.trim() : null,
        occurredAt: r.occurredAt,
        createdAt: r.createdAt,
      };
    });

    const last = page[page.length - 1];
    return NextResponse.json<HistoryPage>({
      entries,
      nextCursor:
        hasMore && last
          ? encodeCursor({ at: last.occurredAt, id: last.id })
          : null,
    });
  } catch (error) {
    console.error(
      'Error fetching history:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch history' },
      { status: 500 },
    );
  }
}
