import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';

type Params = { params: Promise<{ id: string }> };

const STAGE_COLUMNS = 'id, serviceId, name, position, isTerminal';

async function serviceIdFrom(params: Params['params']): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function listStages(serviceId: number) {
  const { data, error } = await supabaseAdmin
    .from('ServiceStages')
    .select(STAGE_COLUMNS)
    .eq('serviceId', serviceId)
    // Template stages only; a customized case's own stages carry caseId.
    .is('caseId', null)
    .order('position', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

/** GET /api/services/[id]/stages — the service's stages in order. */
export async function GET(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['read'] });
    if (!auth.ok) return auth.response;
    const serviceId = await serviceIdFrom(params);
    if (!serviceId) return NextResponse.json({ error: 'Invalid service ID' }, { status: 400 });
    return NextResponse.json({ stages: await listStages(serviceId) });
  } catch (error) {
    console.error('Error fetching stages:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to fetch stages' }, { status: 500 });
  }
}

/** POST /api/services/[id]/stages — { name, isTerminal? } appended at the end. */
export async function POST(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['update'] });
    if (!auth.ok) return auth.response;
    const serviceId = await serviceIdFrom(params);
    if (!serviceId) return NextResponse.json({ error: 'Invalid service ID' }, { status: 400 });

    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return NextResponse.json({ error: 'name is required' }, { status: 400 });

    const existing = await listStages(serviceId);
    const position = existing.length ? existing[existing.length - 1].position + 1 : 0;

    const { data, error } = await supabaseAdmin
      .from('ServiceStages')
      .insert({
        serviceId,
        name,
        position,
        isTerminal: Boolean(body.isTerminal),
        createdBy: auth.session.user.id,
      })
      .select(STAGE_COLUMNS)
      .single();
    if (error) throw error;
    return NextResponse.json({ stage: data }, { status: 201 });
  } catch (error) {
    console.error('Error creating stage:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to create stage' }, { status: 500 });
  }
}

/** PUT /api/services/[id]/stages — { order: stageId[] } sets the stage order. */
export async function PUT(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['update'] });
    if (!auth.ok) return auth.response;
    const serviceId = await serviceIdFrom(params);
    if (!serviceId) return NextResponse.json({ error: 'Invalid service ID' }, { status: 400 });

    const body = await request.json();
    const order: unknown = body.order;
    const existing = await listStages(serviceId);
    const ids = new Set(existing.map((s) => s.id));
    if (
      !Array.isArray(order) ||
      order.length !== existing.length ||
      new Set(order).size !== order.length ||
      !order.every((id) => ids.has(Number(id)))
    ) {
      return NextResponse.json(
        { error: 'order must list every stage of this service exactly once' },
        { status: 400 }
      );
    }

    for (const [position, id] of order.entries()) {
      const { error } = await supabaseAdmin
        .from('ServiceStages')
        .update({ position })
        .eq('id', Number(id))
        .eq('serviceId', serviceId)
        .is('caseId', null);
      if (error) throw error;
    }
    return NextResponse.json({ stages: await listStages(serviceId) });
  } catch (error) {
    console.error('Error reordering stages:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to reorder stages' }, { status: 500 });
  }
}
