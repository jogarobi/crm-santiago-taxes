import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { loadCaseDetail, logCaseHistory } from '@/lib/server/cases';

type Params = { params: Promise<{ id: string }> };

async function caseIdFrom(params: Params['params']): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function notCustomized() {
  return NextResponse.json(
    { error: "Customize this case's stages first." },
    { status: 409 },
  );
}

/**
 * POST /api/cases/[id]/stages
 *   { customize: true }        copies the service's stages onto the case.
 *   { name, isTerminal? }      adds a stage at the end (customizes first).
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;
    const caseId = await caseIdFrom(params);
    if (!caseId) return NextResponse.json({ error: 'Invalid case ID' }, { status: 400 });

    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!body.customize && !name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 });
    }

    const { data: customized, error: rpcError } = await supabaseAdmin.rpc(
      'customize_case_stages',
      { p_case: caseId, p_actor_uid: session.user.id },
    );
    if (rpcError?.message === 'CASE_NOT_FOUND') {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    }
    if (rpcError) throw rpcError;

    if (name) {
      const detail = await loadCaseDetail(caseId);
      if (!detail) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
      const last = detail.stages[detail.stages.length - 1];
      const { error } = await supabaseAdmin.from('ServiceStages').insert({
        serviceId: detail.serviceId,
        caseId,
        name,
        position: last ? last.position + 1 : 0,
        isTerminal: Boolean(body.isTerminal),
        createdBy: session.user.id,
      });
      if (error) throw error;
    }

    const detail = await loadCaseDetail(caseId);
    if (!detail) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    if (customized) {
      await logCaseHistory({
        session,
        caseRow: { id: caseId, clientId: detail.accountId, businessId: detail.businessId },
        title: `${detail.serviceName ?? 'Case'}: stages customized for this case`,
      });
    }
    return NextResponse.json({ case: detail }, { status: name ? 201 : 200 });
  } catch (error) {
    console.error(
      'Error customizing case stages:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json({ error: 'Failed to update stages' }, { status: 500 });
  }
}

/** PUT /api/cases/[id]/stages — { order: stageId[] } sets the case's stage order. */
export async function PUT(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['update'] });
    if (!auth.ok) return auth.response;
    const caseId = await caseIdFrom(params);
    if (!caseId) return NextResponse.json({ error: 'Invalid case ID' }, { status: 400 });

    const detail = await loadCaseDetail(caseId);
    if (!detail) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    if (!detail.customStages) return notCustomized();

    const body = await request.json();
    const order: unknown = body.order;
    const ids = new Set(detail.stages.map((s) => s.id));
    if (
      !Array.isArray(order) ||
      order.length !== ids.size ||
      new Set(order).size !== order.length ||
      !order.every((id) => ids.has(Number(id)))
    ) {
      return NextResponse.json(
        { error: 'order must list every stage of this case exactly once' },
        { status: 400 },
      );
    }

    for (const [position, id] of order.entries()) {
      const { error } = await supabaseAdmin
        .from('ServiceStages')
        .update({ position })
        .eq('id', Number(id))
        .eq('caseId', caseId);
      if (error) throw error;
    }
    return NextResponse.json({ case: await loadCaseDetail(caseId) });
  } catch (error) {
    console.error(
      'Error reordering case stages:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json({ error: 'Failed to reorder stages' }, { status: 500 });
  }
}

/**
 * DELETE /api/cases/[id]/stages — back to the service's stages. The case
 * lands on the template stage with the same name, else the first one.
 */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;
    const caseId = await caseIdFrom(params);
    if (!caseId) return NextResponse.json({ error: 'Invalid case ID' }, { status: 400 });

    const before = await loadCaseDetail(caseId);
    if (!before) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    if (!before.customStages) return NextResponse.json({ case: before });

    const { error } = await supabaseAdmin.rpc('reset_case_stages', {
      p_case: caseId,
      p_actor_uid: session.user.id,
    });
    if (error?.message === 'NO_STAGES') {
      return NextResponse.json(
        { error: 'The service has no stages to go back to.' },
        { status: 409 },
      );
    }
    if (error) throw error;

    const detail = await loadCaseDetail(caseId);
    if (!detail) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    await logCaseHistory({
      session,
      caseRow: { id: caseId, clientId: detail.accountId, businessId: detail.businessId },
      title: `${detail.serviceName ?? 'Case'}: back to the service's stages (${detail.stageName ?? 'first stage'})`,
    });
    return NextResponse.json({ case: detail });
  } catch (error) {
    console.error(
      'Error resetting case stages:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json({ error: 'Failed to reset stages' }, { status: 500 });
  }
}
