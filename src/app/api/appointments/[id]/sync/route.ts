import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {actorFromSession, apiRequirePermission} from '@/lib/auth-utils';
import {
  linkClientToSquare,
  SquareLinkError,
} from '@/lib/server/square-customers';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ appointment: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;
    const actor = actorFromSession(session);

    const { id } = await params;
    const body = await request.json();

    if (!body.accountId) {
      return NextResponse.json(
        { error: 'Missing required field: accountId' },
        { status: 400 }
      );
    }

    const numericId = parseInt(id);
    const filter = isNaN(numericId)
      ? `squareId.eq.${id}`
      : `squareId.eq.${id},id.eq.${numericId}`;

    const { data: updated, error } = await supabaseAdmin
      .from('Appointments')
      .update({
        clientId: body.accountId,
        updatedAt: new Date().toISOString(),
        updatedBy: actor,
      })
      .or(filter)
      .select();

    if (error) throw error;

    if (!updated || updated.length === 0) {
      return NextResponse.json(
        { error: 'Appointment not found' },
        { status: 404 }
      );
    }

    // If customerId is provided, link the client to that Square customer.
    // A client already linked elsewhere keeps its link; the appointment is
    // still attached above.
    if (body.customerId) {
      try {
        await linkClientToSquare({
          clientId: Number(body.accountId),
          squareCustomerId: String(body.customerId),
          session,
          source: 'appointment',
        });
      } catch (linkError) {
        if (!(linkError instanceof SquareLinkError)) throw linkError;
      }
    }

    return NextResponse.json({
      success: true,
      appointment: updated[0],
    });
  } catch (error) {
    console.error('Error syncing appointment:', error);
    return NextResponse.json(
      { error: 'Failed to sync appointment' },
      { status: 500 }
    );
  }
}
