import { NextResponse } from 'next/server';
import { apiRequirePermission, getCurrentStaff } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory, summarize } from '@/lib/history';
import type { Database } from '@/db/db.types';

type TaskUpdate = Database['public']['Tables']['Tasks']['Update'];

const STATUS_LABELS: Record<string, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
};

type TaskRow = {
  id: number;
  clientId: number | null;
  businessId: number | null;
  content: string;
  status: string;
  staffId: number;
  caseId: number | null;
  dueAt: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
};

function mapTask(r: TaskRow) {
  return {
    id: r.id,
    accountId: r.clientId,
    businessId: r.businessId,
    content: r.content,
    status: r.status,
    assignedTo: r.staffId != null ? String(r.staffId) : null,
    caseId: r.caseId,
    dueAt: r.dueAt,
    createdAt: r.createdAt,
    createdBy: r.createdBy,
    updatedAt: r.updatedAt,
    updatedBy: r.updatedBy,
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ task: ['read'] });
    if (!auth.ok) return auth.response;
    const { session, role } = auth;

    const { id } = await params;
    const taskId = parseInt(id);

    if (isNaN(taskId)) {
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    }

    const { data: task, error } = await supabaseAdmin
      .from('Tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle();

    if (error) throw error;
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    if (role !== 'owner') {
      const staff = await getCurrentStaff(session);
      if (!staff || task.staffId !== staff.id) {
        return NextResponse.json(
          { error: 'Access denied. This task is not assigned to you.' },
          { status: 403 }
        );
      }
    }

    return NextResponse.json({ success: true, task: mapTask(task as TaskRow) });
  } catch (error) {
    console.error('Error fetching task:', error);
    return NextResponse.json({ error: 'Failed to fetch task' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ task: ['update'] });
    if (!auth.ok) return auth.response;
    const { session, role } = auth;

    const { id } = await params;
    const taskId = parseInt(id);
    const body = await request.json();

    if (isNaN(taskId)) {
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    if (role !== 'owner') {
      const staff = await getCurrentStaff(session);
      if (!staff || existing.staffId !== staff.id) {
        return NextResponse.json(
          { error: 'Access denied. This task is not assigned to you.' },
          { status: 403 }
        );
      }
    }

    const updateData: TaskUpdate = {
      updatedBy: session.user.id,
      updatedAt: new Date().toISOString(),
    };
    if (body.content !== undefined) updateData.content = body.content;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.assignedTo !== undefined)
      updateData.staffId = parseInt(body.assignedTo);
    if (body.accountId !== undefined)
      updateData.clientId = body.accountId == null ? null : Number(body.accountId);
    if (body.businessId !== undefined)
      updateData.businessId =
        body.businessId == null ? null : Number(body.businessId);

    const { data: updated, error } = await supabaseAdmin
      .from('Tasks')
      .update(updateData)
      .eq('id', taskId)
      .select()
      .single();

    if (error) throw error;

    const name = summarize(updated.content, 60);
    let title: string | null = null;
    if (existing.status !== updated.status) {
      title =
        updated.status === 'done'
          ? `Task completed: ${name}`
          : `Task moved to ${STATUS_LABELS[updated.status] ?? updated.status}: ${name}`;
    } else if (existing.staffId !== updated.staffId) {
      title = `Task reassigned: ${name}`;
    } else if (existing.content !== updated.content) {
      title = `Task edited: ${name}`;
    }
    if (title) {
      await logHistory({
        session,
        clientId: updated.clientId,
        businessId: updated.businessId,
        caseId: updated.caseId,
        category: 'work',
        title,
        entity: 'task',
        entityId: updated.id,
      });
    }

    return NextResponse.json({ success: true, task: mapTask(updated as TaskRow) });
  } catch (error) {
    console.error('Error updating task:', error);
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ task: ['delete'] });
    if (!auth.ok) return auth.response;
    const { session, role } = auth;

    const { id } = await params;
    const taskId = parseInt(id);

    if (isNaN(taskId)) {
      return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    if (role !== 'owner') {
      const staff = await getCurrentStaff(session);
      if (!staff || existing.staffId !== staff.id) {
        return NextResponse.json(
          { error: 'Access denied. This task is not assigned to you.' },
          { status: 403 }
        );
      }
    }

    const { error } = await supabaseAdmin.from('Tasks').delete().eq('id', taskId);

    if (error) throw error;

    await logHistory({
      session,
      clientId: existing.clientId,
      businessId: existing.businessId,
      caseId: existing.caseId,
      category: 'work',
      title: `Task deleted: ${summarize(existing.content, 60)}`,
      entity: 'task',
      entityId: existing.id,
    });

    return NextResponse.json(
      { success: true, message: 'Task deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error deleting task:', error);
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}
