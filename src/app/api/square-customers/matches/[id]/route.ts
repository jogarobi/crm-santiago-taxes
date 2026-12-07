import { NextResponse } from 'next/server';
import { z } from 'zod';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  linkClientToSquare,
  SquareLinkError,
  unlinkBusinessFromSquare,
  unlinkClientFromSquare,
} from '@/lib/server/square-customers';

type Params = { params: Promise<{ id: string }> };

const bodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('link'),
    clientId: z.number().int().positive(),
  }),
  z.object({ action: z.literal('dismiss') }),
  z.object({ action: z.literal('unlink') }),
]);

/**
 * PATCH /api/square-customers/matches/[id]
 * Owner only. { action: 'link', clientId } picks a candidate, 'dismiss'
 * hides a review row, 'unlink' undoes a link. Decided rows are never changed
 * by later match runs.
 */
export async function PATCH(request: Request, { params }: Params) {
  const auth = await apiRequirePermission({ client: ['update'] });
  if (!auth.ok) return auth.response;
  if (auth.role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = Number((await params).id);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
  const body = parsed.data;

  try {
    const { data: match, error } = await supabaseAdmin
      .from('SquareCustomerMatches')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!match) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const decided = { decidedBy: auth.session.user.id, decidedAt: now };

    if (body.action === 'link') {
      if (!match.candidateClientIds.includes(body.clientId)) {
        return NextResponse.json(
          { error: 'That client is not a candidate for this customer' },
          { status: 400 },
        );
      }
      await linkClientToSquare({
        clientId: body.clientId,
        squareCustomerId: match.squareCustomerId,
        session: auth.session,
        source: 'Square match review',
      });
      await supabaseAdmin
        .from('SquareCustomerMatches')
        .update({ status: 'linked', clientId: body.clientId, ...decided })
        .eq('id', id);
    } else if (body.action === 'dismiss') {
      await supabaseAdmin
        .from('SquareCustomerMatches')
        .update({ status: 'dismissed', ...decided })
        .eq('id', id);
    } else {
      if (match.status === 'linked' && match.businessId) {
        await unlinkBusinessFromSquare({
          businessId: match.businessId,
          session: auth.session,
          reason: 'Square match undone',
        });
        return NextResponse.json({ success: true });
      }
      if (match.status !== 'linked' || !match.clientId) {
        return NextResponse.json(
          { error: 'This match is not linked' },
          { status: 400 },
        );
      }
      const { data: client } = await supabaseAdmin
        .from('Clients')
        .select('squareId')
        .eq('id', match.clientId)
        .maybeSingle();
      if (client?.squareId === match.squareCustomerId) {
        // Also marks this row unlinked.
        await unlinkClientFromSquare({
          clientId: match.clientId,
          session: auth.session,
          reason: 'Square match undone',
        });
      } else {
        // The client was relinked by hand since; only retire this row.
        await supabaseAdmin
          .from('SquareCustomerMatches')
          .update({ status: 'unlinked', ...decided })
          .eq('id', id);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof SquareLinkError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    console.error(
      'Error updating Square match:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to update match' },
      { status: 500 },
    );
  }
}
