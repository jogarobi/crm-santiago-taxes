import { NextResponse } from 'next/server';
import { format, parseISO } from 'date-fns';
import { checkPermissions } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { badRequest, logChatError, requireChat } from '@/lib/server/chat';
import type { ChatReference } from '@/lib/types/chat';

const LABEL_MAX = 60;

const REFERENCE_KINDS = [
  'all',
  'client',
  'business',
  'task',
  'note',
  'touchpoint',
  'appointment',
] as const;
type ReferenceKind = (typeof REFERENCE_KINDS)[number];

type Can = (r: 'client' | 'business' | 'task' | 'note' | 'appointment') => boolean;

function short(text: string | null | undefined, max = LABEL_MAX) {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function positiveInt(value: string | null) {
  if (!value) return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * GET /api/chat/references?q=&type=    records matching q (2+ characters).
 *   type=all (default): clients, businesses and work items; or one kind:
 *   client, business, task, note, touchpoint, appointment.
 * GET /api/chat/references?clientId=    a client's open work items, latest
 * GET /api/chat/references?businessId=  notes and touchpoints, and (clients)
 *                                        upcoming appointments
 *
 * Feeds the @ picker in chat. Only titles and short labels, and only kinds of
 * record the caller can read.
 */
export async function GET(request: Request) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;
    const can = (resource: 'client' | 'business' | 'task' | 'note' | 'appointment') =>
      checkPermissions(auth.role, { [resource]: ['read'] });

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') ?? '').trim();
    const clientId = positiveInt(searchParams.get('clientId'));
    const businessId = positiveInt(searchParams.get('businessId'));

    if (clientId || businessId) {
      return NextResponse.json({
        references: await partyReferences(clientId, businessId, can),
      });
    }
    if (q.length < 2) return badRequest('Type at least 2 characters');
    if (q.length > 100) return badRequest('Search is too long');

    const typeParam = searchParams.get('type') ?? 'all';
    if (!REFERENCE_KINDS.includes(typeParam as ReferenceKind)) {
      return badRequest('Invalid type');
    }
    const type = typeParam as ReferenceKind;
    const references = await searchReferences(q, type, can);
    return NextResponse.json({ references });
  } catch (error) {
    logChatError('search references', error);
    return NextResponse.json(
      { error: 'Failed to search' },
      { status: 500 },
    );
  }
}

async function partyReferences(
  clientId: number | null,
  businessId: number | null,
  can: Can,
): Promise<ChatReference[]> {
  const out: ChatReference[] = [];
  const party = clientId ? 'clientId' : 'businessId';
  const partyId = (clientId ?? businessId)!;

  // The client or business itself first.
  if (clientId && can('client')) {
    const { data } = await supabaseAdmin
      .from('Clients')
      .select('id, firstName, lastName')
      .eq('id', clientId)
      .maybeSingle();
    if (!data) return [];
    out.push({
      type: 'client',
      id: data.id,
      label: short(`${data.firstName} ${data.lastName}`),
      detail: 'Client',
    });
  } else if (businessId && can('business')) {
    const { data } = await supabaseAdmin
      .from('Businesses')
      .select('id, name')
      .eq('id', businessId)
      .maybeSingle();
    if (!data) return [];
    out.push({ type: 'business', id: data.id, label: short(data.name), detail: 'Business' });
  } else {
    return [];
  }

  const [tasks, history, appointments] = await Promise.all([
    can('task')
      ? supabaseAdmin
          .from('Tasks')
          .select('id, title')
          .eq(party, partyId)
          .neq('status', 'done')
          .is('parentTaskId', null)
          .order('id', { ascending: false })
          .limit(8)
      : null,
    can('note')
      ? supabaseAdmin
          .from('Activities')
          .select('id, category, title, occurredAt')
          .eq(party, partyId)
          .in('category', ['note', 'contact'])
          .order('occurredAt', { ascending: false })
          .limit(10)
      : null,
    clientId && can('appointment')
      ? supabaseAdmin
          .from('Appointments')
          .select('id, service, startAt, status')
          .eq('clientId', clientId)
          .gte('startAt', new Date().toISOString())
          .order('startAt', { ascending: true })
          .limit(5)
      : null,
  ]);
  if (tasks?.error) throw tasks.error;
  if (history?.error) throw history.error;
  if (appointments?.error) throw appointments.error;

  for (const t of tasks?.data ?? []) {
    out.push({ type: 'task', id: t.id, label: short(t.title), detail: 'Open work item' });
  }
  for (const a of history?.data ?? []) {
    const date = format(parseISO(a.occurredAt), 'MMM d');
    out.push({
      type: 'activity',
      id: a.id,
      label: short(a.title),
      detail: `${a.category === 'note' ? 'Note' : 'Touchpoint'} · ${date}`,
    });
  }
  for (const a of appointments?.data ?? []) {
    if (a.status?.toUpperCase().startsWith('CANCEL')) continue;
    const when = format(parseISO(a.startAt), 'MMM d, h:mm a');
    out.push({
      type: 'appointment',
      id: a.id,
      label: short(`${a.service || 'Appointment'} · ${format(parseISO(a.startAt), 'MMM d')}`),
      detail: `Appointment · ${when}`,
    });
  }
  return out;
}

function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, '\\$&')}%`;
}

async function searchReferences(
  q: string,
  type: ReferenceKind,
  can: Can,
): Promise<ChatReference[]> {
  const out: ChatReference[] = [];
  const all = type === 'all';
  const limit = all ? 5 : 15;
  const pattern = likePattern(q);

  if (
    (all || type === 'client' || type === 'business') &&
    (can('client') || can('business'))
  ) {
    const { data, error } = await supabaseAdmin.rpc('search_crm', {
      q,
      max_results: limit,
    });
    if (error) throw error;
    for (const r of data ?? []) {
      if (r.kind === 'client' && can('client') && (all || type === 'client')) {
        out.push({ type: 'client', id: r.id, label: short(r.name), detail: 'Client', drill: true });
      } else if (r.kind === 'business' && can('business') && (all || type === 'business')) {
        out.push({ type: 'business', id: r.id, label: short(r.name), detail: 'Business', drill: true });
      }
    }
  }

  if ((all || type === 'task') && can('task')) {
    const { data, error } = await supabaseAdmin
      .from('Tasks')
      .select('id, title, status')
      .ilike('title', pattern)
      .is('parentTaskId', null)
      .order('id', { ascending: false })
      .limit(limit * 2);
    if (error) throw error;
    // Open items first, then the newest finished ones.
    const sorted = [...(data ?? [])]
      .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'))
      .slice(0, limit);
    for (const t of sorted) {
      out.push({
        type: 'task',
        id: t.id,
        label: short(t.title),
        detail: t.status === 'done' ? 'Work item · Done' : 'Work item',
      });
    }
  }

  if ((type === 'note' || type === 'touchpoint') && can('note')) {
    const { data, error } = await supabaseAdmin
      .from('Activities')
      .select('id, title, occurredAt, Clients(firstName, lastName), Businesses(name)')
      .eq('category', type === 'note' ? 'note' : 'contact')
      .ilike('title', pattern)
      .order('occurredAt', { ascending: false })
      .limit(limit);
    if (error) throw error;
    for (const a of data ?? []) {
      const client = a.Clients as { firstName: string; lastName: string } | null;
      const business = a.Businesses as { name: string } | null;
      const party =
        business?.name ?? (client ? `${client.firstName} ${client.lastName}`.trim() : null);
      out.push({
        type: 'activity',
        id: a.id,
        label: short(a.title),
        detail: [
          type === 'note' ? 'Note' : 'Touchpoint',
          party,
          format(parseISO(a.occurredAt), 'MMM d'),
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }
  }

  if (type === 'appointment' && can('appointment')) {
    // Quoted values in the or() filter; characters that would break it are
    // dropped from the search.
    const safe = `"${likePattern(q.replace(/[",()\\]/g, ' '))}"`;
    const { data, error } = await supabaseAdmin
      .from('Appointments')
      .select('id, service, accountName, startAt, status')
      .or(`service.ilike.${safe},accountName.ilike.${safe}`)
      .order('startAt', { ascending: false })
      .limit(limit);
    if (error) throw error;
    for (const a of data ?? []) {
      out.push({
        type: 'appointment',
        id: a.id,
        label: short(`${a.service || 'Appointment'} · ${format(parseISO(a.startAt), 'MMM d')}`),
        detail: [
          'Appointment',
          a.accountName,
          format(parseISO(a.startAt), 'MMM d, yyyy h:mm a'),
          a.status?.toUpperCase().startsWith('CANCEL') ? 'Cancelled' : null,
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }
  }

  return out;
}
