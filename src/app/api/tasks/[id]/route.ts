import { NextResponse } from 'next/server';
import { apiRequirePermission, getCurrentStaff } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory, summarize } from '@/lib/history';
import {
  TASK_SELECT,
  contentFrom,
  mapTask,
  nextDueDate,
  parseRecurrence,
  splitContent,
} from '@/lib/server/tasks';
import type { Database } from '@/db/db.types';
import type { RecurrenceFreq } from '@/lib/types/task';

type TaskRow = Database['public']['Tables']['Tasks']['Row'];
type TaskUpdate = Database['public']['Tables']['Tasks']['Update'];
type Params = { params: Promise<{ id: string }> };
type SessionLike = { user: { id: string; email: string } };

const STATUS_LABELS: Record<string, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
};

async function parseId(params: Params['params']): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Owners see every task; others only tasks assigned to them or created by them. */
async function canAccess(
  task: Pick<TaskRow, 'staffId' | 'createdByStaffId'>,
  role: string,
  session: SessionLike,
): Promise<boolean> {
  if (role === 'owner') return true;
  const me = await getCurrentStaff(session);
  return !!me && (task.staffId === me.id || task.createdByStaffId === me.id);
}

const forbidden = () =>
  NextResponse.json(
    {
      error:
        'Access denied. This task is not assigned to you or created by you.',
    },
    { status: 403 },
  );

export async function GET(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ task: ['read'] });
    if (!auth.ok) return auth.response;

    const taskId = await parseId(params);
    if (!taskId)
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });

    const { data: task, error } = await supabaseAdmin
      .from('Tasks')
      .select(TASK_SELECT)
      .eq('id', taskId)
      .maybeSingle();
    if (error) throw error;
    if (!task)
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    if (!(await canAccess(task, auth.role, auth.session))) return forbidden();

    return NextResponse.json({ success: true, task: mapTask(task) });
  } catch (error) {
    console.error(
      'Error fetching task:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to fetch task' },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/tasks/[id] — any of: title, details, content (legacy), status,
 * assignedTo, accountId, businessId, dueAt, waitingOn, recurrence.
 *
 * Marking a recurring task done creates the next one, due one interval after
 * this one's due date (or after today when it had none).
 */
export async function PUT(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ task: ['update'] });
    if (!auth.ok) return auth.response;
    const { session, role } = auth;

    const taskId = await parseId(params);
    if (!taskId)
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    const body = await request.json();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!existing)
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    if (!(await canAccess(existing, role, session))) return forbidden();

    const now = new Date().toISOString();
    const update: TaskUpdate = { updatedBy: session.user.id, updatedAt: now };

    let title = existing.title;
    let details = existing.details;
    if (body.content !== undefined && body.title === undefined) {
      ({ title, details } = splitContent(String(body.content)));
    }
    if (body.title !== undefined) {
      title = String(body.title).trim();
      if (!title)
        return NextResponse.json(
          { error: 'Title cannot be empty' },
          { status: 400 },
        );
      if (title.length > 200) {
        return NextResponse.json(
          { error: 'Title is too long (200 max)' },
          { status: 400 },
        );
      }
    }
    if (body.details !== undefined) {
      details =
        typeof body.details === 'string' && body.details.trim()
          ? body.details.trim()
          : null;
    }
    if (title !== existing.title || details !== existing.details) {
      update.title = title;
      update.details = details;
      update.content = contentFrom(title, details);
    }

    if (body.status !== undefined && body.status !== existing.status) {
      update.status = body.status;
      update.completedAt = body.status === 'done' ? now : null;
    }
    if (body.assignedTo !== undefined) {
      const staffId = Number(body.assignedTo);
      if (!Number.isInteger(staffId) || staffId <= 0) {
        return NextResponse.json(
          { error: 'Invalid assignedTo' },
          { status: 400 },
        );
      }
      update.staffId = staffId;
    }
    if (body.accountId !== undefined)
      update.clientId = body.accountId == null ? null : Number(body.accountId);
    if (body.businessId !== undefined)
      update.businessId =
        body.businessId == null ? null : Number(body.businessId);
    if (body.dueAt !== undefined) {
      if (body.dueAt !== null && isNaN(Date.parse(body.dueAt))) {
        return NextResponse.json({ error: 'Invalid dueAt' }, { status: 400 });
      }
      update.dueAt = body.dueAt ? new Date(body.dueAt).toISOString() : null;
    }
    if (body.waitingOn !== undefined) {
      update.waitingOn =
        typeof body.waitingOn === 'string' && body.waitingOn.trim()
          ? body.waitingOn.trim()
          : null;
    }
    const recurrence = parseRecurrence(body.recurrence);
    if (recurrence === 'invalid') {
      return NextResponse.json(
        { error: 'Invalid recurrence' },
        { status: 400 },
      );
    }
    if (recurrence !== undefined) {
      update.recurrenceFreq = recurrence?.freq ?? null;
      update.recurrenceInterval = recurrence?.interval ?? 1;
    }

    // Recurring: completing it creates the next occurrence. The successor is
    // created first and looked up before inserting, so a failed save, a retry
    // or a reopen-and-complete never loses or duplicates it (a unique index
    // on parentTaskId + dueAt backs this up where it exists).
    const after = { ...existing, ...update };
    let next = null;
    if (existing.status !== 'done' && after.status === 'done' && after.recurrenceFreq) {
      const due = nextDueDate(after.dueAt ? new Date(after.dueAt) : new Date(), {
        freq: after.recurrenceFreq as RecurrenceFreq,
        interval: after.recurrenceInterval,
      }).toISOString();
      const seriesRoot = existing.parentTaskId ?? existing.id;
      const findSuccessor = () =>
        supabaseAdmin
          .from('Tasks')
          .select(TASK_SELECT)
          .eq('parentTaskId', seriesRoot)
          .eq('dueAt', due)
          .maybeSingle();
      let { data: successor, error: findError } = await findSuccessor();
      if (findError) throw findError;
      if (!successor) {
        const { data: created, error: nextError } = await supabaseAdmin
          .from('Tasks')
          .insert({
            clientId: after.clientId,
            businessId: after.businessId,
            caseId: after.caseId,
            title: after.title,
            details: after.details,
            content: after.content,
            status: 'todo',
            staffId: after.staffId,
            dueAt: due,
            recurrenceFreq: after.recurrenceFreq,
            recurrenceInterval: after.recurrenceInterval,
            parentTaskId: seriesRoot,
            createdBy: session.user.id,
            createdByStaffId: after.createdByStaffId,
            createdAt: now,
          })
          .select(TASK_SELECT)
          .single();
        if (nextError?.code === '23505') {
          // Created concurrently by another request: use that one.
          ({ data: successor, error: findError } = await findSuccessor());
          if (findError) throw findError;
        } else if (nextError) {
          throw nextError;
        } else {
          successor = created;
        }
      }
      next = successor ? mapTask(successor) : null;
    }

    const { data: updated, error } = await supabaseAdmin
      .from('Tasks')
      .update(update)
      .eq('id', taskId)
      .select(TASK_SELECT)
      .single();
    if (error) throw error;

    const name = summarize(updated.title, 60);
    const changes: string[] = [];
    if (existing.dueAt !== updated.dueAt) changes.push('due date');
    if (existing.clientId !== updated.clientId || existing.businessId !== updated.businessId) {
      changes.push('client or business');
    }
    if (
      existing.recurrenceFreq !== updated.recurrenceFreq ||
      existing.recurrenceInterval !== updated.recurrenceInterval
    ) {
      changes.push('repeat');
    }
    if (existing.title !== updated.title || existing.details !== updated.details) {
      changes.push('details');
    }
    let historyTitle: string | null = null;
    if (existing.status !== updated.status) {
      historyTitle =
        updated.status === 'done'
          ? `Task completed: ${name}`
          : `Task moved to ${STATUS_LABELS[updated.status] ?? updated.status}: ${name}`;
    } else if (existing.staffId !== updated.staffId) {
      historyTitle = `Task reassigned: ${name}`;
    } else if (existing.waitingOn !== updated.waitingOn) {
      historyTitle = updated.waitingOn
        ? `Task waiting on ${updated.waitingOn}: ${name}`
        : `Task no longer waiting: ${name}`;
    } else if (changes.length) {
      historyTitle = `Task edited (${changes.join(', ')}): ${name}`;
    }
    if (historyTitle) {
      await logHistory({
        session,
        clientId: updated.clientId,
        businessId: updated.businessId,
        caseId: updated.caseId,
        category: 'work',
        title: historyTitle,
        entity: 'task',
        entityId: updated.id,
      });
    }

    return NextResponse.json({ success: true, task: mapTask(updated), next });
  } catch (error) {
    console.error(
      'Error updating task:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to update task' },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ task: ['delete'] });
    if (!auth.ok) return auth.response;
    const { session, role } = auth;

    const taskId = await parseId(params);
    if (!taskId)
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!existing)
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    if (!(await canAccess(existing, role, session))) return forbidden();

    const { error } = await supabaseAdmin
      .from('Tasks')
      .delete()
      .eq('id', taskId);
    if (error) throw error;

    await logHistory({
      session,
      clientId: existing.clientId,
      businessId: existing.businessId,
      caseId: existing.caseId,
      category: 'work',
      title: `Task deleted: ${summarize(existing.title, 60)}`,
      entity: 'task',
      entityId: existing.id,
    });

    return NextResponse.json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    console.error(
      'Error deleting task:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to delete task' },
      { status: 500 },
    );
  }
}
