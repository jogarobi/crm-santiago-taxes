import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';

type Params = { params: Promise<{ id: string }> };

const TEMPLATE_COLUMNS =
  'id, serviceId, stageId, title, offsetDays, assignStaffId, position';

async function serviceIdFrom(params: Params['params']): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** GET /api/services/[id]/templates — all task templates of the service. */
export async function GET(_request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['read'] });
    if (!auth.ok) return auth.response;
    const serviceId = await serviceIdFrom(params);
    if (!serviceId) return NextResponse.json({ error: 'Invalid service ID' }, { status: 400 });

    const { data, error } = await supabaseAdmin
      .from('ServiceTaskTemplates')
      .select(TEMPLATE_COLUMNS)
      .eq('serviceId', serviceId)
      .is('caseId', null)
      .order('position', { ascending: true });
    if (error) throw error;
    return NextResponse.json({ templates: data ?? [] });
  } catch (error) {
    console.error('Error fetching templates:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
  }
}

/** POST — { title, stageId?: number|null, offsetDays?, assignStaffId? } */
export async function POST(request: Request, { params }: Params) {
  try {
    const auth = await apiRequirePermission({ service: ['update'] });
    if (!auth.ok) return auth.response;
    const serviceId = await serviceIdFrom(params);
    if (!serviceId) return NextResponse.json({ error: 'Invalid service ID' }, { status: 400 });

    const body = await request.json();
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) return NextResponse.json({ error: 'title is required' }, { status: 400 });

    const offsetDays = body.offsetDays === undefined ? 0 : Number(body.offsetDays);
    if (!Number.isInteger(offsetDays) || offsetDays < 0) {
      return NextResponse.json({ error: 'offsetDays must be 0 or more' }, { status: 400 });
    }

    const stageId = body.stageId == null ? null : Number(body.stageId);
    if (stageId !== null) {
      const { data: stage } = await supabaseAdmin
        .from('ServiceStages')
        .select('serviceId, caseId')
        .eq('id', stageId)
        .maybeSingle();
      if (!stage || stage.serviceId !== serviceId || stage.caseId !== null) {
        return NextResponse.json(
          { error: 'Stage does not belong to this service' },
          { status: 400 }
        );
      }
    }

    const { count } = await supabaseAdmin
      .from('ServiceTaskTemplates')
      .select('id', { count: 'exact', head: true })
      .eq('serviceId', serviceId)
      .is('caseId', null);

    const { data, error } = await supabaseAdmin
      .from('ServiceTaskTemplates')
      .insert({
        serviceId,
        stageId,
        title,
        offsetDays,
        assignStaffId: body.assignStaffId == null ? null : Number(body.assignStaffId),
        position: count ?? 0,
        createdBy: auth.session.user.id,
      })
      .select(TEMPLATE_COLUMNS)
      .single();
    if (error) throw error;
    return NextResponse.json({ template: data }, { status: 201 });
  } catch (error) {
    console.error('Error creating template:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to create template' }, { status: 500 });
  }
}
