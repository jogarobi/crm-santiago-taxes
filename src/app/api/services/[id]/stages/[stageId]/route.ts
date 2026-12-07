import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Database } from '@/db/db.types';

type StageUpdate = Database['public']['Tables']['ServiceStages']['Update'];
type Params = { params: Promise<{ id: string; stageId: string }> };

async function ids(params: Params['params']) {
  const { id, stageId } = await params;
  const serviceId = Number(id);
  const stage = Number(stageId);
  return Number.isInteger(serviceId) && Number.isInteger(stage) && serviceId > 0 && stage > 0
    ? { serviceId, stageId: stage }
    : null;
}

/** PATCH — { name?, isTerminal? } */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['update'] });
    if (!auth.ok) return auth.response;
    const parsed = await ids(params);
    if (!parsed) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const body = await request.json();
    const update: StageUpdate = {};
    if (body.name !== undefined) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) return NextResponse.json({ error: 'name cannot be empty' }, { status: 400 });
      update.name = name;
    }
    if (body.isTerminal !== undefined) update.isTerminal = Boolean(body.isTerminal);

    // Case-only stages are edited through /api/cases/[id]/stages.
    const { data: template, error: templateError } = await supabaseAdmin
      .from('ServiceStages')
      .select('id')
      .eq('id', parsed.stageId)
      .eq('serviceId', parsed.serviceId)
      .is('caseId', null)
      .maybeSingle();
    if (templateError) throw templateError;
    if (!template) return NextResponse.json({ error: 'Stage not found' }, { status: 404 });

    const { data, error } = await supabaseAdmin
      .rpc('update_case_stage_definition', {
        p_service: parsed.serviceId,
        p_stage: parsed.stageId,
        p_actor_uid: auth.session.user.id,
        p_update: update,
      })
      .select('id, serviceId, name, position, isTerminal')
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Stage not found' }, { status: 404 });

    return NextResponse.json({ stage: data });
  } catch (error) {
    console.error('Error updating stage:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to update stage' }, { status: 500 });
  }
}

/** DELETE — refused with 409 while any case is in this stage. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['update'] });
    if (!auth.ok) return auth.response;
    const parsed = await ids(params);
    if (!parsed) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const { count, error: countError } = await supabaseAdmin
      .from('Cases')
      .select('id', { count: 'exact', head: true })
      .eq('stageId', parsed.stageId);
    if (countError) throw countError;
    if ((count ?? 0) > 0) {
      return NextResponse.json(
        {
          error: `${count} case${count === 1 ? ' is' : 's are'} in this stage. Move ${count === 1 ? 'it' : 'them'} first.`,
        },
        { status: 409 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('ServiceStages')
      .delete()
      .eq('id', parsed.stageId)
      .eq('serviceId', parsed.serviceId)
      .is('caseId', null)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      return NextResponse.json({ error: 'Stage not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting stage:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to delete stage' }, { status: 500 });
  }
}
