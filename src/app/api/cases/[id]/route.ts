import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  CASE_SELECT,
  createTasksFromTemplates,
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
    let newStage: { id: number; name: string; isTerminal: boolean } | null = null;

    if (body.stageId !== undefined && Number(body.stageId) !== existing.stageId) {
      const { data: stage, error: stageError } = await supabaseAdmin
        .from('ServiceStages')
        .select('id, name, isTerminal, serviceId')
        .eq('id', Number(body.stageId))
        .maybeSingle();
      if (stageError) throw stageError;
      if (!stage || stage.serviceId !== existing.serviceId) {
        return NextResponse.json(
          { error: "Stage does not belong to this case's service" },
          { status: 400 }
        );
      }
      newStage = stage;
      update.stageId = stage.id;
      update.stageChangedAt = now;
      update.closedAt = stage.isTerminal ? now : null;
    }

    if (body.staffId !== undefined) {
      const staffId = body.staffId === null ? null : Number(body.staffId);
      if (staffId !== null && !(Number.isInteger(staffId) && staffId > 0)) {
        return NextResponse.json({ error: 'Invalid staffId' }, { status: 400 });
      }
      if (staffId !== existing.staffId) {
        update.staffId = staffId;
        changes.push('owner');
      }
    }
    if (body.nextStep !== undefined) {
      const nextStep = body.nextStep?.trim() || null;
      if (nextStep !== existing.nextStep) {
        update.nextStep = nextStep;
        changes.push('next step');
      }
    }
    if (body.dueAt !== undefined) {
      if (body.dueAt !== null && isNaN(Date.parse(body.dueAt))) {
        return NextResponse.json({ error: 'Invalid dueAt' }, { status: 400 });
      }
      const dueAt = body.dueAt ? new Date(body.dueAt).toISOString() : null;
      const before = existing.dueAt ? new Date(existing.dueAt).toISOString() : null;
      if (dueAt !== before) {
        update.dueAt = dueAt;
        changes.push('due date');
      }
    }

    const { data: updated, error } = await supabaseAdmin
      .from('Cases')
      .update(update)
      .eq('id', caseId)
      .select(CASE_SELECT)
      .single();
    if (error) throw error;

    const service = updated.Services?.name ?? 'Case';
    if (newStage) {
      const created = await createTasksFromTemplates({
        caseRow: updated,
        stageId: newStage.id,
        session,
      });
      await logCaseHistory({
        session,
        caseRow: updated,
        entity: 'case_stage',
        title: newStage.isTerminal
          ? `${service} completed (${newStage.name})`
          : existing.closedAt
            ? `${service} reopened: moved to ${newStage.name}`
            : `${service} moved to ${newStage.name}`,
        body: created > 0 ? `${created} task${created === 1 ? '' : 's'} created` : null,
      });
    }
    if (changes.length > 0) {
      await logCaseHistory({
        session,
        caseRow: updated,
        title: `${service}: updated ${changes.join(', ')}`,
      });
    }

    const detail = await loadDetail(caseId);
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
