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
  STAGE_ERRORS,
  STATUS_LABELS,
  statusLabel,
} from '@/lib/server/tasks';
import type { Database } from '@/db/db.types';
import type { RecurrenceFreq } from '@/lib/types/task';
import { recurrenceLabel } from '@/lib/tasks';
import { format } from 'date-fns';

type TaskUpdate = Database['public']['Tables']['Tasks']['Update'];
type Params = { params: Promise<{ id: string }> };

async function parseId(params: Params['params']): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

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
    const { session } = auth;

    const taskId = await parseId(params);
    if (!taskId)
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    const body = await request.json();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Tasks')
      .select(TASK_SELECT)
      .eq('id', taskId)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!existing)
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });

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

    // Service items take their status from their stage.
    const stageId =
      body.stageId === undefined || body.stageId === null
        ? null
        : Number(body.stageId);
    if (stageId !== null && (!Number.isInteger(stageId) || stageId <= 0)) {
      return NextResponse.json({ error: 'Invalid stageId' }, { status: 400 });
    }
    const comment =
      typeof body.comment === 'string' && body.comment.trim()
        ? body.comment.trim()
        : null;
    if (comment && comment.length > 1000) {
      return NextResponse.json(
        { error: 'Comment is too long (max 1000 characters)' },
        { status: 400 },
      );
    }
    if (
      existing.stageId &&
      body.status !== undefined &&
      body.status !== existing.status
    ) {
      return NextResponse.json(
        { error: 'Move a service item by changing its stage.' },
        { status: 400 },
      );
    }
    // Link or unlink a service without stages. A staged item changes service
    // only by moving to another service's stage.
    if (body.serviceId !== undefined && stageId === null) {
      const next =
        body.serviceId === null ? null : Number(body.serviceId);
      if (next !== null && (!Number.isInteger(next) || next <= 0)) {
        return NextResponse.json(
          { error: 'Invalid serviceId' },
          { status: 400 },
        );
      }
      if (existing.stageId && next !== existing.serviceId) {
        return NextResponse.json(
          { error: 'Move a service item by changing its stage.' },
          { status: 400 },
        );
      }
      update.serviceId = next;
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

    const after = { ...existing, ...update };
    let next = null;
    let saved;
    let stageMove: { from: string | null; to: string; moved: boolean } | null =
      null;
    if (stageId !== null) {
      // Move first: if the stage is refused, nothing has been saved yet.
      const me = await getCurrentStaff(session);
      const { data: move, error: moveError } = await supabaseAdmin.rpc(
        'move_task_stage',
        {
          p_task: taskId,
          p_stage: stageId,
          p_actor_uid: session.user.id,
          p_actor_staff: me?.id ?? null,
          p_update: {},
        },
      );
      if (moveError) {
        const known = STAGE_ERRORS[moveError.message];
        if (known) {
          return NextResponse.json(
            { error: known.message },
            { status: known.status },
          );
        }
        throw moveError;
      }
      const row = move?.[0];
      stageMove = row
        ? { from: row.from_stage, to: row.to_stage, moved: row.moved }
        : null;

      // Then the other edits, minus what the stage decides.
      const edits: TaskUpdate = { ...update };
      delete edits.status;
      delete edits.completedAt;
      if (row?.is_terminal) delete edits.waitingOn;
      const { error: editError } = await supabaseAdmin
        .from('Tasks')
        .update(edits)
        .eq('id', taskId);
      if (editError) throw editError;
      saved = await supabaseAdmin
        .from('Tasks')
        .select(TASK_SELECT)
        .eq('id', taskId)
        .single();
    } else if (existing.status !== 'done' && after.status === 'done' && after.recurrenceFreq) {
      const due = nextDueDate(after.dueAt ? new Date(after.dueAt) : new Date(now), {
        freq: after.recurrenceFreq as RecurrenceFreq,
        interval: after.recurrenceInterval,
      }).toISOString();
      const { data: successorId, error } = await supabaseAdmin.rpc('complete_recurring_task', {
        p_task: taskId,
        p_expected_updated_at: existing.updatedAt,
        p_update: update,
        p_next_due: due,
      });
      if (error?.message === 'TASK_CHANGED') {
        return NextResponse.json({ error: 'Task changed. Refresh and try again.' }, { status: 409 });
      }
      if (error?.message === 'TASK_NOT_FOUND') {
        return NextResponse.json({ error: 'Task not found' }, { status: 404 });
      }
      if (error) throw error;
      const [completed, successor] = await Promise.all([
        supabaseAdmin.from('Tasks').select(TASK_SELECT).eq('id', taskId).single(),
        supabaseAdmin.from('Tasks').select(TASK_SELECT).eq('id', successorId).maybeSingle(),
      ]);
      if (successor.error) throw successor.error;
      if (successor.data) {
        next = mapTask(successor.data);
      }
      saved = completed;
    } else {
      saved = await supabaseAdmin.from('Tasks').update(update).eq('id', taskId).select(TASK_SELECT).single();
    }
    const { data: updated, error } = saved;
    if (error) throw error;

    const name = summarize(updated.title, 200);
    // What changed, with old and new values, for the history entry's body.
    const diffs: FieldDiff[] = [];
    const diff = (field: string, from: string, to: string) => {
      if (from !== to) diffs.push({ field, from, to });
    };
    diff('Title', summarize(existing.title, 80), summarize(updated.title, 80));
    diff('Details', preview(existing.details), preview(updated.details));
    diff('Due date', dueLabel(existing.dueAt), dueLabel(updated.dueAt));
    diff('Assignee', staffLabel(existing.Staff), staffLabel(updated.Staff));
    diff('Client or business', partyLabel(existing), partyLabel(updated));
    diff('Repeat', repeatLabel(existing), repeatLabel(updated));
    if (!stageMove) {
      diff(
        'Service',
        existing.Services?.name ?? NONE,
        updated.Services?.name ?? NONE,
      );
    }
    const changes = diffs
      .filter((d) => d.field !== 'Assignee')
      .map((d) => d.field.toLowerCase());
    let historyTitle: string | null = null;
    let fromStatus: string | null = null;
    let toStatus: string | null = null;
    const fromLabel = statusLabel(existing.status, existing.waitingOn);
    const toLabel = statusLabel(updated.status, updated.waitingOn);
    if (stageMove?.moved) {
      fromStatus = stageMove.from;
      toStatus = stageMove.to;
      historyTitle = stageMove.from
        ? `${name}: ${stageMove.from} → ${stageMove.to}`
        : `${name} linked to ${updated.Services?.name ?? 'a service'} at ${stageMove.to}`;
    } else if (!updated.stageId && fromLabel !== toLabel) {
      fromStatus = fromLabel;
      toStatus = toLabel;
    }
    if (historyTitle) {
      // Stage move already described.
    } else if (existing.status !== updated.status) {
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
      // Autosave sends one request per field. Fold a burst of edits by the
      // same person into their last "Task edited" entry.
      if (await foldIntoRecentEdit(updated.id, session.user.id, diffs, name)) {
        historyTitle = null;
      }
    }
    if (historyTitle) {
      await logHistory({
        session,
        clientId: updated.clientId,
        businessId: updated.businessId,
        category: 'work',
        title: historyTitle,
        entity: 'task',
        entityId: updated.id,
        fromStatus,
        toStatus,
        // Status changes carry the mover's comment; other entries list
        // each changed field as "Field: old → new".
        body: toStatus ? comment : diffBody(diffs),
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

type FieldDiff = { field: string; from: string; to: string };

const EDIT_FOLD_MS = 15 * 60 * 1000;
const EDIT_PREFIX = 'Task edited (';
const ARROW = ' → ';
const NONE = '—';

function preview(text: string | null): string {
  return text?.trim() ? summarize(text, 80) : NONE;
}

function dueLabel(iso: string | null): string {
  return iso ? format(new Date(iso), 'MMM d, yyyy') : NONE;
}

function staffLabel(
  s: { firstName: string; lastName: string } | null | undefined,
): string {
  return s ? `${s.firstName} ${s.lastName}`.trim() : 'Unassigned';
}

function partyLabel(t: {
  Businesses?: { name: string } | null;
  Clients?: { firstName: string; lastName: string } | null;
}): string {
  if (t.Businesses) return t.Businesses.name;
  if (t.Clients) return `${t.Clients.firstName} ${t.Clients.lastName}`.trim();
  return NONE;
}

function repeatLabel(t: {
  recurrenceFreq: string | null;
  recurrenceInterval: number;
}): string {
  if (!t.recurrenceFreq) return 'Does not repeat';
  return (
    recurrenceLabel({
      freq: t.recurrenceFreq as RecurrenceFreq,
      interval: t.recurrenceInterval,
    }) ?? 'Does not repeat'
  );
}

function diffBody(diffs: FieldDiff[]): string | null {
  return diffs.length
    ? diffs.map((d) => `${d.field}: ${d.from}${ARROW}${d.to}`).join('\n')
    : null;
}

/** Reads diffBody's output back. Lines it can't parse are dropped. */
function parseDiffBody(body: string | null): FieldDiff[] {
  return (body ?? '').split('\n').flatMap((line) => {
    const colon = line.indexOf(': ');
    const arrow = line.lastIndexOf(ARROW);
    return colon > 0 && arrow > colon
      ? [
          {
            field: line.slice(0, colon),
            from: line.slice(colon + 2, arrow),
            to: line.slice(arrow + ARROW.length),
          },
        ]
      : [];
  });
}

/**
 * If the task's latest history entry is a "Task edited" entry by the same
 * user within EDIT_FOLD_MS, merges these changes into it (keeping each
 * field's first old value and latest new value) and returns true.
 * Never throws: on any failure the caller logs a new entry instead.
 */
async function foldIntoRecentEdit(
  taskId: number,
  userId: string,
  diffs: FieldDiff[],
  name: string,
): Promise<boolean> {
  try {
    const { data: last } = await supabaseAdmin
      .from('Activities')
      .select('id, title, body, createdBy, occurredAt')
      .eq('entity', 'task')
      .eq('entityId', taskId)
      .order('occurredAt', { ascending: false })
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (
      !last ||
      last.createdBy !== userId ||
      !last.title.startsWith(EDIT_PREFIX) ||
      Date.now() - new Date(last.occurredAt).getTime() > EDIT_FOLD_MS
    ) {
      return false;
    }
    const merged = new Map(parseDiffBody(last.body).map((d) => [d.field, d]));
    for (const d of diffs) {
      const prev = merged.get(d.field);
      merged.set(d.field, { ...d, from: prev ? prev.from : d.from });
    }
    // A field changed and then changed back is no change.
    const kept = [...merged.values()].filter((d) => d.from !== d.to);
    const kinds = kept
      .filter((d) => d.field !== 'Assignee')
      .map((d) => d.field.toLowerCase());
    const { error } = await supabaseAdmin
      .from('Activities')
      .update({
        title: `${EDIT_PREFIX}${(kinds.length ? kinds : ['details']).join(', ')}): ${name}`,
        body: diffBody(kept),
        occurredAt: new Date().toISOString(),
      })
      .eq('id', last.id);
    return !error;
  } catch {
    return false;
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ task: ['delete'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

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

    const { error } = await supabaseAdmin
      .from('Tasks')
      .delete()
      .eq('id', taskId);
    if (error) throw error;

    await logHistory({
      session,
      clientId: existing.clientId,
      businessId: existing.businessId,
      category: 'work',
      title: `Task deleted: ${summarize(existing.title, 200)}`,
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
