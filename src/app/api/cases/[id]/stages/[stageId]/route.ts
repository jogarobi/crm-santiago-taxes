import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { loadCaseDetail } from '@/lib/server/cases';
import type { Database } from '@/db/db.types';

type StageUpdate = Database['public']['Tables']['ServiceStages']['Update'];
type Params = { params: Promise<{ id: string; stageId: string }> };

async function ids(params: Params['params']) {
  const { id, stageId } = await params;
  const caseId = Number(id);
  const stage = Number(stageId);
  return Number.isInteger(caseId) && Number.isInteger(stage) && caseId > 0 && stage > 0
    ? { caseId, stageId: stage }
    : null;
}

/** A stage that belongs to this case (only customized cases have any). */
async function caseStage(caseId: number, stageId: number) {
  const { data, error } = await supabaseAdmin
    .from('ServiceStages')
    .select('id, serviceId')
    .eq('id', stageId)
    .eq('caseId', caseId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** PATCH — { name?, isTerminal? } for one of the case's own stages. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['update'] });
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

    const stage = await caseStage(parsed.caseId, parsed.stageId);
    if (!stage) return NextResponse.json({ error: 'Stage not found' }, { status: 404 });

    // Same function as template stages: closes or reopens the case when its
    // current stage becomes (or stops being) final.
    const { error } = await supabaseAdmin.rpc('update_case_stage_definition', {
      p_service: stage.serviceId,
      p_stage: parsed.stageId,
      p_actor_uid: auth.session.user.id,
      p_update: update,
    });
    if (error) throw error;

    return NextResponse.json({ case: await loadCaseDetail(parsed.caseId) });
  } catch (error) {
    console.error(
      'Error updating case stage:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json({ error: 'Failed to update stage' }, { status: 500 });
  }
}

/** DELETE — refused while the case is in this stage, or if it's the last one. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['update'] });
    if (!auth.ok) return auth.response;
    const parsed = await ids(params);
    if (!parsed) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const detail = await loadCaseDetail(parsed.caseId);
    if (!detail) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    if (!detail.stages.some((s) => s.id === parsed.stageId) || !detail.customStages) {
      return NextResponse.json({ error: 'Stage not found' }, { status: 404 });
    }
    if (detail.stageId === parsed.stageId) {
      return NextResponse.json(
        { error: 'The case is in this stage. Move it to another stage first.' },
        { status: 409 },
      );
    }
    if (detail.stages.length === 1) {
      return NextResponse.json(
        { error: 'A case needs at least one stage.' },
        { status: 409 },
      );
    }

    const { error } = await supabaseAdmin
      .from('ServiceStages')
      .delete()
      .eq('id', parsed.stageId)
      .eq('caseId', parsed.caseId);
    if (error) throw error;

    return NextResponse.json({ case: await loadCaseDetail(parsed.caseId) });
  } catch (error) {
    console.error(
      'Error deleting case stage:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json({ error: 'Failed to delete stage' }, { status: 500 });
  }
}
