import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Database } from '@/db/db.types';

type ActivityUpdate = Database['public']['Tables']['Activities']['Update'];

/** Edit a logged touchpoint: its type, note and linked service. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ note: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await params;
    const touchpointId = parseInt(id);
    if (isNaN(touchpointId)) {
      return NextResponse.json(
        { error: 'Invalid touchpoint ID' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const update: ActivityUpdate = {
      updatedBy: session.user.id,
      updatedAt: new Date().toISOString(),
    };

    if (body.note !== undefined) {
      const note = String(body.note).trim();
      if (!note) {
        return NextResponse.json(
          { error: 'Note cannot be empty' },
          { status: 400 }
        );
      }
      update.title = note;
    }

    let type: { id: number; name: string; icon: string | null } | null = null;
    if (body.type !== undefined) {
      const { data, error } = await supabaseAdmin
        .from('ActitityTypes')
        .select('id, name, icon')
        .eq('name', String(body.type))
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        return NextResponse.json(
          { error: 'Invalid touchpoint type' },
          { status: 400 }
        );
      }
      type = data;
      update.typeId = data.id;
    }

    let serviceName: string | null = null;
    if (body.serviceId !== undefined) {
      const serviceId =
        body.serviceId === null ? null : parseInt(String(body.serviceId));
      if (serviceId !== null && isNaN(serviceId)) {
        return NextResponse.json(
          { error: 'Invalid service ID' },
          { status: 400 }
        );
      }
      if (serviceId !== null) {
        const { data, error } = await supabaseAdmin
          .from('Services')
          .select('name')
          .eq('id', serviceId)
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          return NextResponse.json(
            { error: 'Service not found' },
            { status: 400 }
          );
        }
        serviceName = data.name;
      }
      update.entity = serviceId !== null ? 'service' : null;
      update.entityId = serviceId;
    }

    const { data, error } = await supabaseAdmin
      .from('Activities')
      .update(update)
      .eq('id', touchpointId)
      .eq('category', 'contact')
      .select('id, title, entity, entityId, typeId')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json(
        { error: 'Touchpoint not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      touchpoint: {
        id: data.id,
        title: data.title,
        entity: data.entity,
        entityId: data.entityId,
        ...(type && { typeName: type.name, typeIcon: type.icon }),
        ...(body.serviceId !== undefined && { serviceName }),
      },
    });
  } catch (error) {
    console.error('Error updating touchpoint:', error);
    return NextResponse.json(
      { error: 'Failed to update touchpoint' },
      { status: 500 }
    );
  }
}

/** Delete a logged touchpoint. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ note: ['delete'] });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const touchpointId = parseInt(id);
    if (isNaN(touchpointId)) {
      return NextResponse.json(
        { error: 'Invalid touchpoint ID' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('Activities')
      .delete()
      .eq('id', touchpointId)
      .eq('category', 'contact')
      .select('id');

    if (error) throw error;
    if (!data?.length) {
      return NextResponse.json(
        { error: 'Touchpoint not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting touchpoint:', error);
    return NextResponse.json(
      { error: 'Failed to delete touchpoint' },
      { status: 500 }
    );
  }
}
