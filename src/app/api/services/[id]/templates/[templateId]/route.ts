import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Database } from '@/db/db.types';

type TemplateUpdate = Database['public']['Tables']['ServiceTaskTemplates']['Update'];
type Params = { params: Promise<{ id: string; templateId: string }> };

const TEMPLATE_COLUMNS =
  'id, serviceId, stageId, title, offsetDays, assignStaffId, position';

async function ids(params: Params['params']) {
  const { id, templateId } = await params;
  const serviceId = Number(id);
  const template = Number(templateId);
  return Number.isInteger(serviceId) && Number.isInteger(template) && serviceId > 0 && template > 0
    ? { serviceId, templateId: template }
    : null;
}

/** PATCH — { title?, stageId?, offsetDays?, assignStaffId? } */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['update'] });
    if (!auth.ok) return auth.response;
    const parsed = await ids(params);
    if (!parsed) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const body = await request.json();
    const update: TemplateUpdate = {};
    if (body.title !== undefined) {
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) return NextResponse.json({ error: 'title cannot be empty' }, { status: 400 });
      update.title = title;
    }
    if (body.offsetDays !== undefined) {
      const offsetDays = Number(body.offsetDays);
      if (!Number.isInteger(offsetDays) || offsetDays < 0) {
        return NextResponse.json({ error: 'offsetDays must be 0 or more' }, { status: 400 });
      }
      update.offsetDays = offsetDays;
    }
    if (body.assignStaffId !== undefined) {
      update.assignStaffId = body.assignStaffId === null ? null : Number(body.assignStaffId);
    }
    if (body.stageId !== undefined) {
      const stageId = body.stageId === null ? null : Number(body.stageId);
      if (stageId !== null) {
        const { data: stage } = await supabaseAdmin
          .from('ServiceStages')
          .select('serviceId, caseId')
          .eq('id', stageId)
          .maybeSingle();
        if (!stage || stage.serviceId !== parsed.serviceId || stage.caseId !== null) {
          return NextResponse.json(
            { error: 'Stage does not belong to this service' },
            { status: 400 }
          );
        }
      }
      update.stageId = stageId;
    }

    const { data, error } = await supabaseAdmin
      .from('ServiceTaskTemplates')
      .update(update)
      .eq('id', parsed.templateId)
      .eq('serviceId', parsed.serviceId)
      .is('caseId', null)
      .select(TEMPLATE_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    return NextResponse.json({ template: data });
  } catch (error) {
    console.error('Error updating template:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to update template' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['update'] });
    if (!auth.ok) return auth.response;
    const parsed = await ids(params);
    if (!parsed) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

    const { data, error } = await supabaseAdmin
      .from('ServiceTaskTemplates')
      .delete()
      .eq('id', parsed.templateId)
      .eq('serviceId', parsed.serviceId)
      .is('caseId', null)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting template:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
  }
}
