import { NextResponse } from 'next/server';
import { apiRequirePermission, getCurrentStaff } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  CASE_SELECT,
  logCaseHistory,
  mapCase,
  openTaskCounts,
} from '@/lib/server/cases';
import type { Database } from '@/db/db.types';
import type { CaseDetail } from '@/lib/types/case';

type CaseUpdate = Database['public']['Tables']['Cases']['Update'];
type Params = { params: Promise<{ id: string }> };

async function parseId(params: Params['params']): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function loadDetail(caseId: number): Promise<CaseDetail | null> {
  const { data, error } = await supabaseAdmin
    .from('Cases')
    .select(CASE_SELECT)
    .eq('id', caseId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const [{ data: stages, error: stagesError }, counts] = await Promise.all([
    supabaseAdmin
      .from('ServiceStages')
      .select('id, serviceId, name, position, isTerminal')
      .eq('serviceId', data.serviceId)
      .order('position', { ascending: true }),
    openTaskCounts([caseId]),
  ]);
  if (stagesError) throw stagesError;

  return { ...mapCase(data, counts.get(caseId) ?? 0), stages: stages ?? [] };
}

export async function GET(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['read'] });
    if (!auth.ok) return auth.response;

    const caseId = await parseId(params);
    if (!caseId) return NextResponse.json({ error: 'Invalid case ID' }, { status: 400 });

    const detail = await loadDetail(caseId);
    if (!detail) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    return NextResponse.json({ case: detail });
  } catch (error) {
    console.error(
      'Error fetching case:',
      error instanceof Error ? error.message : 'unknown error'
    );
    return NextResponse.json({ error: 'Failed to fetch case' }, { status: 500 });
  }
}

/**
 * PATCH /api/cases/[id] — { stageId?, staffId?, nextStep?, dueAt? }
 *
 * Moving to another stage sets stageChangedAt, logs history and creates that
 * stage's template tasks. Entering a final stage closes the case; moving out
 * of one reopens it.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const caseId = await parseId(params);
    if (!caseId) return NextResponse.json({ error: 'Invalid case ID' }, { status: 400 });
    const body = await request.json();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Cases')
      .select(CASE_SELECT)
      .eq('id', caseId)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!existing) return NextResponse.json({ error: 'Case not found' }, { status: 404 });

    const now = new Date().toISOString();
    const update: CaseUpdate = { updatedAt: now, updatedBy: session.user.id };
    const changes: string[] = [];
    const stageId = body.stageId === undefined ? null : Number(body.stageId);
    if (stageId !== null && (!Number.isSafeInteger(stageId) || stageId <= 0)) {
      return NextResponse.json({ error: 'Invalid stageId' }, { status: 400 });
    }

    if (body.staffId !== undefined) {
      const staffId = body.staffId === null ? null : Number(body.staffId);
      update.staffId = staffId;
      if (staffId !== null && !(Number.isInteger(staffId) && staffId > 0)) {
        return NextResponse.json({ error: 'Invalid staffId' }, { status: 400 });
      }
      update.staffId = staffId;
      if (staffId !== existing.staffId) {
        changes.push('owner');
      }
    }
    if (body.nextStep !== undefined) {
      const nextStep = body.nextStep?.trim() || null;
      update.nextStep = nextStep;
      if (nextStep !== existing.nextStep) {
        changes.push('next step');
      }
    }
    if (body.dueAt !== undefined) {
      if (body.dueAt !== null && isNaN(Date.parse(body.dueAt))) {
        return NextResponse.json({ error: 'Invalid dueAt' }, { status: 400 });
      }
      const dueAt = body.dueAt ? new Date(body.dueAt).toISOString() : null;
      const before = existing.dueAt ? new Date(existing.dueAt).toISOString() : null;
      update.dueAt = dueAt;
      if (dueAt !== before) {
        changes.push('due date');
      }
    }

    let transition = null;
    if (stageId !== null) {
      const actor = await getCurrentStaff(session);
      const { data, error } = await supabaseAdmin.rpc('move_case_stage', {
        p_case: caseId,
        p_stage: stageId,
        p_actor_uid: session.user.id,
        p_actor_staff: actor?.id ?? null,
        p_update: update,
      }).single();
      if (error?.message === 'CASE_NOT_FOUND') {
        return NextResponse.json({ error: 'Case not found' }, { status: 404 });
      }
      if (error?.message === 'STAGE_NOT_IN_SERVICE') {
        return NextResponse.json(
          { error: "Stage does not belong to this case's service" },
          { status: 400 },
        );
      }
      if (error) throw error;
      transition = data;
    } else {
      const { error } = await supabaseAdmin.from('Cases').update(update).eq('id', caseId);
      if (error) throw error;
    }

    const detail = await loadDetail(caseId);
    if (!detail) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    const caseRow = { id: detail.id, clientId: detail.accountId, businessId: detail.businessId };
    const service = detail.serviceName ?? 'Case';
    if (transition?.moved) {
      const created = transition.tasks_created;
      await logCaseHistory({
        session,
        caseRow,
        entity: 'case_stage',
        title: transition.is_terminal
          ? `${service} completed (${transition.stage_name})`
          : transition.was_closed
            ? `${service} reopened: moved to ${transition.stage_name}`
            : `${service} moved to ${transition.stage_name}`,
        body: created > 0 ? `${created} task${created === 1 ? '' : 's'} created` : null,
      });
    }
    if (changes.length > 0) {
      await logCaseHistory({
        session,
        caseRow,
        title: `${service}: updated ${changes.join(', ')}`,
      });
    }

    return NextResponse.json({ case: detail });
  } catch (error) {
    console.error(
      'Error updating case:',
      error instanceof Error ? error.message : 'unknown error'
    );
    return NextResponse.json({ error: 'Failed to update case' }, { status: 500 });
  }
}

/** DELETE /api/cases/[id] — removes the case. Its tasks and history stay, unlinked. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ case: ['delete'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const caseId = await parseId(params);
    if (!caseId) return NextResponse.json({ error: 'Invalid case ID' }, { status: 400 });

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Cases')
      .select(CASE_SELECT)
      .eq('id', caseId)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!existing) return NextResponse.json({ error: 'Case not found' }, { status: 404 });

    // Log first: the entry's caseId is cleared by the FK when the case goes.
    await logCaseHistory({
      session,
      caseRow: existing,
      title: `Case deleted: ${existing.Services?.name ?? 'service'}`,
    });

    const { error } = await supabaseAdmin.from('Cases').delete().eq('id', caseId);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(
      'Error deleting case:',
      error instanceof Error ? error.message : 'unknown error'
    );
    return NextResponse.json({ error: 'Failed to delete case' }, { status: 500 });
  }
}
