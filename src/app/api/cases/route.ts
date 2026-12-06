import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAppSettings } from '@/lib/server/settings';
import {
  CASE_SELECT,
  createTasksFromTemplates,
  logCaseHistory,
  mapCase,
  openTaskCounts,
} from '@/lib/server/cases';

function parseOptionalId(value: unknown): number | null | 'invalid' {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 'invalid';
}

/**
 * GET /api/cases?accountId=&businessId=&staffId=&serviceId=&status=open|closed|all&stalled=true
 * Defaults to open cases. stalled=true: open cases with no stage change and no
 * history entry for the stalledCaseDays setting.
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ case: ['read'] });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') ?? 'open';
    if (!['open', 'closed', 'all'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    let query = supabaseAdmin.from('Cases').select(CASE_SELECT);

    for (const [param, column] of [
      ['accountId', 'clientId'],
      ['businessId', 'businessId'],
      ['staffId', 'staffId'],
      ['serviceId', 'serviceId'],
    ] as const) {
      const raw = searchParams.get(param);
      if (raw === null) continue;
      const id = parseOptionalId(raw);
      if (id === 'invalid' || id === null) {
        return NextResponse.json(
          { error: `Invalid ${param}` },
          { status: 400 },
        );
      }
      query = query.eq(column, id);
    }

    if (status === 'open') query = query.is('closedAt', null);
    if (status === 'closed') query = query.not('closedAt', 'is', null);

    let cutoff: string | null = null;
    if (searchParams.get('stalled') === 'true') {
      const { stalledCaseDays } = await getAppSettings();
      cutoff = new Date(
        Date.now() - stalledCaseDays * 86_400_000,
      ).toISOString();
      query = query.is('closedAt', null).lt('stageChangedAt', cutoff);
    }

    const { data: rows, error } = await query
      .order('dueAt', { ascending: true, nullsFirst: false })
      .order('openedAt', { ascending: false })
      .limit(cutoff ? 2000 : 200);
    if (error) throw error;

    let data = rows ?? [];
    if (cutoff && data.length) {
      // Drop cases that had any history since the cutoff (work still
      // happening). Chunked to keep the request URL short.
      const ids = data.map((c) => c.id);
      const active = new Set<number | null>();
      for (let i = 0; i < ids.length; i += 300) {
        const { data: recent, error: recentError } = await supabaseAdmin
          .from('Activities')
          .select('caseId')
          .in('caseId', ids.slice(i, i + 300))
          .gte('occurredAt', cutoff);
        if (recentError) throw recentError;
        for (const r of recent ?? []) active.add(r.caseId);
      }
      // Filter first, then cap, so quiet cases aren't cut off by busy ones.
      data = data.filter((c) => !active.has(c.id)).slice(0, 200);
    }

    const counts = await openTaskCounts(data.map((r) => r.id));
    const serviceIds = Array.from(new Set(data.map((r) => r.serviceId)));
    const { data: stageRows, error: stagesError } = serviceIds.length
      ? await supabaseAdmin
          .from('ServiceStages')
          .select('id, serviceId, name, position, isTerminal')
          .in('serviceId', serviceIds)
          .order('position', { ascending: true })
      : { data: [], error: null };
    if (stagesError) throw stagesError;
    const cases = data.map((r) => ({
      ...mapCase(r, counts.get(r.id) ?? 0),
      stages: (stageRows ?? []).filter((st) => st.serviceId === r.serviceId),
    }));

    return NextResponse.json({ cases });
  } catch (error) {
    console.error(
      'Error fetching cases:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch cases' },
      { status: 500 },
    );
  }
}

/**
 * POST /api/cases — opens a case at the service's first stage and creates the
 * service's "on open" and first-stage template tasks.
 */
export async function POST(request: Request) {
  try {
    const auth = await apiRequirePermission({ case: ['create'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json();
    const serviceId = parseOptionalId(body.serviceId);
    const clientId = parseOptionalId(body.accountId);
    const businessId = parseOptionalId(body.businessId);
    const staffId = parseOptionalId(body.staffId);

    if (serviceId === null || serviceId === 'invalid') {
      return NextResponse.json(
        { error: 'serviceId is required' },
        { status: 400 },
      );
    }
    if (
      clientId === 'invalid' ||
      businessId === 'invalid' ||
      staffId === 'invalid'
    ) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }
    if (clientId === null && businessId === null) {
      return NextResponse.json(
        { error: 'Either accountId or businessId is required' },
        { status: 400 },
      );
    }
    if (body.dueAt && isNaN(Date.parse(body.dueAt))) {
      return NextResponse.json({ error: 'Invalid dueAt' }, { status: 400 });
    }

    const { data: firstStage, error: stageError } = await supabaseAdmin
      .from('ServiceStages')
      .select('id, name, isTerminal')
      .eq('serviceId', serviceId)
      .order('position', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (stageError) throw stageError;
    if (!firstStage) {
      return NextResponse.json(
        {
          error:
            'This service has no stages yet. Add stages in Settings → Services & stages first.',
        },
        { status: 400 },
      );
    }

    const now = new Date().toISOString();
    const { data: created, error } = await supabaseAdmin
      .from('Cases')
      .insert({
        clientId,
        businessId,
        serviceId,
        stageId: firstStage.id,
        staffId,
        nextStep: body.nextStep?.trim() || null,
        dueAt: body.dueAt ? new Date(body.dueAt).toISOString() : null,
        openedAt: now,
        stageChangedAt: now,
        closedAt: firstStage.isTerminal ? now : null,
        createdAt: now,
        createdBy: session.user.id,
      })
      .select(CASE_SELECT)
      .single();
    if (error) throw error;

    const tasksCreated =
      (await createTasksFromTemplates({
        caseRow: created,
        stageId: null,
        session,
      })) +
      (await createTasksFromTemplates({
        caseRow: created,
        stageId: firstStage.id,
        session,
      }));

    await logCaseHistory({
      session,
      caseRow: created,
      title: `Case opened: ${created.Services?.name ?? 'service'} (${firstStage.name})`,
    });

    return NextResponse.json(
      { case: mapCase(created, tasksCreated), tasksCreated },
      { status: 201 },
    );
  } catch (error) {
    console.error(
      'Error opening case:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json({ error: 'Failed to open case' }, { status: 500 });
  }
}
