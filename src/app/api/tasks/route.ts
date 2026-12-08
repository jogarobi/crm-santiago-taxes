import { NextResponse } from 'next/server';
import { apiRequirePermission, getCurrentStaff } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory, summarize } from '@/lib/history';
import { getAppSettings } from '@/lib/server/settings';
import {
  TASK_SELECT,
  contentFrom,
  mapTask,
  parseRecurrence,
  splitContent,
  STAGE_ERRORS,
  withSubitemCounts,
} from '@/lib/server/tasks';

function intParam(value: string | null): number | null | 'invalid' {
  if (value === null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 'invalid';
}

/**
 * GET /api/tasks
 *   scope=mine|assigned|created  narrow to my tasks (mine = assigned to me OR
 *                                created by me). Omit to see everyone’s work.
 *   status=open|<status>         open = anything not done
 *   sort=completed               most recently completed first
 *   kind=service|general         service work items, or items with no service
 *   topLevel=true                hide sub-items
 *   stalled=true                 open service items with no stage change and
 *                                no history for the stalledCaseDays setting
 *   accountId, businessId, serviceId, stageId, parentTaskId, assignedTo,
 *   search, dateField, dateFrom, dateTo, undated, waiting, party, limit, offset
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ task: ['read'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { searchParams } = new URL(request.url);
    const requested = searchParams.get('scope');
    if (requested && !['mine', 'assigned', 'created'].includes(requested)) {
      return NextResponse.json({ error: 'Invalid scope' }, { status: 400 });
    }
    // Everyone may see every task; scope only narrows the list.
    const scope = requested;
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const limit = Math.min(
      Math.max(parseInt(searchParams.get('limit') || '100') || 100, 1),
      500,
    );
    const offset = Math.max(
      parseInt(searchParams.get('offset') || '0') || 0,
      0,
    );

    let query = supabaseAdmin
      .from('Tasks')
      .select(TASK_SELECT, { count: 'exact' });

    const me = await getCurrentStaff(session);
    const empty = () =>
      NextResponse.json({
        success: true,
        tasks: [],
        count: 0,
        total: 0,
        hasMore: false,
      });

    if (scope) {
      if (!me) return empty();
      if (scope === 'assigned') query = query.eq('staffId', me.id);
      else if (scope === 'created') query = query.eq('createdByStaffId', me.id);
      else query = query.or(`staffId.eq.${me.id},createdByStaffId.eq.${me.id}`);
    }

    for (const [param, column] of [
      ['serviceId', 'serviceId'],
      ['stageId', 'stageId'],
      ['parentTaskId', 'parentTaskId'],
      ['accountId', 'clientId'],
      ['businessId', 'businessId'],
      ['assignedTo', 'staffId'],
    ] as const) {
      const id = intParam(searchParams.get(param));
      if (id === 'invalid') {
        return NextResponse.json(
          { error: `Invalid ${param}` },
          { status: 400 },
        );
      }
      if (id !== null) query = query.eq(column, id);
    }

    const kind = searchParams.get('kind');
    if (kind === 'service') query = query.not('serviceId', 'is', null);
    else if (kind === 'general') query = query.is('serviceId', null);
    if (searchParams.get('topLevel') === 'true') {
      query = query.is('parentTaskId', null);
    }
    let stalledCutoff: string | null = null;
    if (searchParams.get('stalled') === 'true') {
      const { stalledCaseDays } = await getAppSettings();
      stalledCutoff = new Date(
        Date.now() - stalledCaseDays * 86_400_000,
      ).toISOString();
      query = query
        .not('stageId', 'is', null)
        .is('completedAt', null)
        .lt('stageChangedAt', stalledCutoff);
    }

    if (status === 'open') query = query.neq('status', 'done');
    else if (status) query = query.eq('status', status);
    if (search && search.trim()) {
      const term = search
        .trim()
        .replace(/[\\%_]/g, '\\$&')
        .replace(/[,()]/g, ' ');
      query = query.or(`title.ilike.%${term}%,details.ilike.%${term}%`);
    }
    const dateField = searchParams.get('dateField') ?? 'createdAt';
    if (dateField !== 'createdAt' && dateField !== 'dueAt' && dateField !== 'completedAt') {
      return NextResponse.json({ error: 'Invalid date field' }, { status: 400 });
    }
    if ([dateFrom, dateTo].some((date) => date && !Number.isFinite(Date.parse(date)))) {
      return NextResponse.json({ error: 'Invalid date range' }, { status: 400 });
    }
    if (dateFrom) query = query.gte(dateField, dateFrom);
    if (dateTo) query = query.lte(dateField, dateTo);
    if (searchParams.get('undated') === 'true') query = query.is(dateField, null);

    const waiting = searchParams.get('waiting');
    if (waiting === 'true') query = query.not('waitingOn', 'is', null);
    if (waiting === 'false') query = query.is('waitingOn', null);

    const party = searchParams.get('party');
    if (party === 'businesses') query = query.not('businessId', 'is', null);
    if (party === 'people') {
      query = query.is('businessId', null).not('clientId', 'is', null);
    }

    // sort=completed: most recently completed first.
    const ordered =
      searchParams.get('sort') === 'completed'
        ? query.order('completedAt', { ascending: false, nullsFirst: false })
        : query.order('dueAt', { ascending: true, nullsFirst: false });
    const { data, error, count } = await ordered
      .order('createdAt', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;

    let rows = data ?? [];
    if (stalledCutoff && rows.length) {
      // Drop items with any history since the cutoff (work still happening).
      const { data: recent, error: recentError } = await supabaseAdmin
        .from('Activities')
        .select('entityId')
        .eq('entity', 'task')
        .in(
          'entityId',
          rows.map((r) => r.id),
        )
        .gte('occurredAt', stalledCutoff);
      if (recentError) throw recentError;
      const active = new Set((recent ?? []).map((r) => r.entityId));
      rows = rows.filter((r) => !active.has(r.id));
    }
    const tasks = await withSubitemCounts(rows.map(mapTask));
    const total = count ?? 0;

    return NextResponse.json({
      success: true,
      tasks,
      count: tasks.length,
      total,
      hasMore: offset + tasks.length < total,
    });
  } catch (error) {
    console.error(
      'Error fetching tasks:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch tasks' },
      { status: 500 },
    );
  }
}

/**
 * POST /api/tasks — { title, details?, assignedTo? (default: you), accountId?, businessId?,
 * serviceId?, parentTaskId?, dueAt?, waitingOn?, recurrence?: { freq, interval } }.
 * With serviceId the item starts at the service's first stage (plus its
 * template sub-items); the title defaults to the service name. Send
 * useStages: false (or pick a service with no stages) to only link the
 * service: the item keeps the general To do / In progress / Done statuses.
 * Legacy `content` is still accepted: first line → title, rest → details.
 */
export async function POST(request: Request) {
  try {
    const auth = await apiRequirePermission({ task: ['create'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json();

    let title = typeof body.title === 'string' ? body.title.trim() : '';
    let details: string | null =
      typeof body.details === 'string' && body.details.trim()
        ? body.details.trim()
        : null;
    if (!title && typeof body.content === 'string' && body.content.trim()) {
      ({ title, details } = splitContent(body.content));
    }
    const serviceId = intParam(
      body.serviceId == null ? null : String(body.serviceId),
    );
    if (serviceId === 'invalid') {
      return NextResponse.json({ error: 'Invalid serviceId' }, { status: 400 });
    }
    if (!title && serviceId) {
      const { data: service } = await supabaseAdmin
        .from('Services')
        .select('name')
        .eq('id', serviceId)
        .maybeSingle();
      title = service?.name?.trim() ?? '';
    }
    if (!title) {
      return NextResponse.json(
        { error: 'Missing required field: title' },
        { status: 400 },
      );
    }
    if (title.length > 200) {
      return NextResponse.json(
        { error: 'Title is too long (200 max)' },
        { status: 400 },
      );
    }

    const clientId = intParam(
      body.accountId == null ? null : String(body.accountId),
    );
    const businessId = intParam(
      body.businessId == null ? null : String(body.businessId),
    );
    const parentTaskId = intParam(
      body.parentTaskId == null ? null : String(body.parentTaskId),
    );
    const staffId = intParam(
      body.assignedTo != null
        ? String(body.assignedTo)
        : body.staffId != null
          ? String(body.staffId)
          : null,
    );
    if ([clientId, businessId, parentTaskId, staffId].includes('invalid')) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    if (body.dueAt && isNaN(Date.parse(body.dueAt))) {
      return NextResponse.json({ error: 'Invalid dueAt' }, { status: 400 });
    }
    const recurrence = parseRecurrence(body.recurrence);
    if (recurrence === 'invalid') {
      return NextResponse.json(
        { error: 'Invalid recurrence' },
        { status: 400 },
      );
    }

    // Unassigned tasks go to the person creating them.
    const me = await getCurrentStaff(session);
    const assignee = (staffId as number | null) ?? me?.id ?? null;
    if (assignee === null) {
      return NextResponse.json(
        { error: 'Missing required field: assignedTo (staff)' },
        { status: 400 },
      );
    }
    let useStages = !!serviceId && body.useStages !== false;
    if (useStages) {
      const { count } = await supabaseAdmin
        .from('ServiceStages')
        .select('id', { count: 'exact', head: true })
        .eq('serviceId', serviceId as number);
      useStages = (count ?? 0) > 0;
    }
    if (serviceId && useStages) {
      const { data: started, error: startError } = await supabaseAdmin.rpc(
        'start_service_item',
        {
          p_service: serviceId,
          p_client: clientId as number | null,
          p_business: businessId as number | null,
          p_staff: assignee,
          p_title: title,
          p_details: details,
          p_due: body.dueAt ? new Date(body.dueAt).toISOString() : null,
          p_actor_uid: session.user.id,
          p_actor_staff: me?.id ?? null,
        },
      );
      if (startError) {
        const known = STAGE_ERRORS[startError.message];
        if (known) {
          return NextResponse.json(
            { error: known.message },
            { status: known.status },
          );
        }
        throw startError;
      }
      const row = started?.[0];
      const { data: item, error: loadError } = await supabaseAdmin
        .from('Tasks')
        .select(TASK_SELECT)
        .eq('id', row!.task_id)
        .single();
      if (loadError) throw loadError;
      await logHistory({
        session,
        clientId: item.clientId,
        businessId: item.businessId,
        category: 'work',
        title: `Started ${summarize(item.title, 200)} at ${row!.stage_name}`,
        entity: 'task',
        entityId: item.id,
        toStatus: row!.stage_name,
      });
      return NextResponse.json(
        { success: true, task: mapTask(item) },
        { status: 201 },
      );
    }

    const { data, error } = await supabaseAdmin
      .from('Tasks')
      .insert({
        clientId: clientId as number | null,
        businessId: businessId as number | null,
        parentTaskId: parentTaskId as number | null,
        serviceId: (serviceId as number | null) ?? null,
        title,
        details,
        content: contentFrom(title, details),
        status: body.status || 'todo',
        staffId: assignee,
        dueAt: body.dueAt ? new Date(body.dueAt).toISOString() : null,
        waitingOn:
          typeof body.waitingOn === 'string' && body.waitingOn.trim()
            ? body.waitingOn.trim()
            : null,
        recurrenceFreq: recurrence?.freq ?? null,
        recurrenceInterval: recurrence?.interval ?? 1,
        createdBy: session.user.id,
        createdByStaffId: me?.id ?? null,
        createdAt: new Date().toISOString(),
      })
      .select(TASK_SELECT)
      .single();
    if (error) throw error;

    await logHistory({
      session,
      clientId: data.clientId,
      businessId: data.businessId,
      category: 'work',
      title: `Task created: ${summarize(data.title, 200)}`,
      entity: 'task',
      entityId: data.id,
    });

    return NextResponse.json(
      { success: true, task: mapTask(data) },
      { status: 201 },
    );
  } catch (error) {
    console.error(
      'Error creating task:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to create task' },
      { status: 500 },
    );
  }
}
