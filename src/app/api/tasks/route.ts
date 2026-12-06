import { NextResponse } from 'next/server';
import { apiRequirePermission, getCurrentStaff } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory, summarize } from '@/lib/history';
import {
  TASK_SELECT,
  contentFrom,
  mapTask,
  parseRecurrence,
  splitContent,
} from '@/lib/server/tasks';

function intParam(value: string | null): number | null | 'invalid' {
  if (value === null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 'invalid';
}

/**
 * GET /api/tasks
 *   scope=mine|assigned|created  narrow to my tasks (mine = assigned to me OR
 *                                created by me). Without scope, owners see
 *                                every task and everyone else sees "mine".
 *   status=open|<status>         open = anything not done
 *   sort=completed               most recently completed first
 *   accountId, businessId, caseId, assignedTo, search, dateFrom, dateTo,
 *   limit, offset
 */
export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ task: ['read'] });
    if (!auth.ok) return auth.response;
    const { session, role } = auth;

    const { searchParams } = new URL(request.url);
    const requested = searchParams.get('scope');
    if (requested && !['mine', 'assigned', 'created'].includes(requested)) {
      return NextResponse.json({ error: 'Invalid scope' }, { status: 400 });
    }
    // Non-owners never see other people's tasks.
    const scope = requested ?? (role === 'owner' ? null : 'mine');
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
      ['caseId', 'caseId'],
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

    if (status === 'open') query = query.neq('status', 'done');
    else if (status) query = query.eq('status', status);
    if (search && search.trim()) {
      const term = search
        .trim()
        .replace(/[\\%_]/g, '\\$&')
        .replace(/[,()]/g, ' ');
      query = query.or(`title.ilike.%${term}%,details.ilike.%${term}%`);
    }
    if (dateFrom) query = query.gte('createdAt', dateFrom);
    if (dateTo) query = query.lte('createdAt', dateTo);

    // sort=completed: most recently completed first (for "Recently done").
    const ordered =
      searchParams.get('sort') === 'completed'
        ? query.order('completedAt', { ascending: false, nullsFirst: false })
        : query.order('dueAt', { ascending: true, nullsFirst: false });
    const { data, error, count } = await ordered
      .order('createdAt', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;

    const tasks = (data ?? []).map(mapTask);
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
 * caseId?, dueAt?, waitingOn?, recurrence?: { freq, interval } }.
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
    const caseId = intParam(body.caseId == null ? null : String(body.caseId));
    const staffId = intParam(
      body.assignedTo != null
        ? String(body.assignedTo)
        : body.staffId != null
          ? String(body.staffId)
          : null,
    );
    if ([clientId, businessId, caseId, staffId].includes('invalid')) {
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
    const { data, error } = await supabaseAdmin
      .from('Tasks')
      .insert({
        clientId: clientId as number | null,
        businessId: businessId as number | null,
        caseId: caseId as number | null,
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
      caseId: data.caseId,
      category: 'work',
      title: `Task created: ${summarize(data.title, 60)}`,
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
