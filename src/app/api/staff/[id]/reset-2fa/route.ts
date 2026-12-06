import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';

/**
 * POST /api/staff/[id]/reset-2fa — owners only. Removes every MFA factor of
 * the staff member's login, so they set up a new authenticator at their next
 * sign-in (for a lost or replaced phone). A session that is already open
 * keeps working until its access token expires (up to an hour).
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await apiRequirePermission({ staff: ['update'] });
    if (!auth.ok) return auth.response;
    if (auth.role !== 'owner') {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only owners can reset two-step login' },
        { status: 403 },
      );
    }

    const { id } = await params;
    const staffId = Number(id);
    if (!Number.isInteger(staffId) || staffId <= 0) {
      return NextResponse.json({ error: 'Invalid staff ID' }, { status: 400 });
    }

    const { data: staff, error } = await supabaseAdmin
      .from('Staff')
      .select('userId')
      .eq('id', staffId)
      .maybeSingle();
    if (error) throw error;
    if (!staff)
      return NextResponse.json(
        { error: 'Staff member not found' },
        { status: 404 },
      );
    if (!staff.userId) {
      return NextResponse.json(
        { error: 'This staff member has no login' },
        { status: 400 },
      );
    }

    const { data: list, error: listError } =
      await supabaseAdmin.auth.admin.mfa.listFactors({
        userId: staff.userId,
      });
    if (listError) throw listError;
    for (const f of list?.factors ?? []) {
      const { error: delError } =
        await supabaseAdmin.auth.admin.mfa.deleteFactor({
          id: f.id,
          userId: staff.userId,
        });
      if (delError) throw delError;
    }

    return NextResponse.json({
      success: true,
      removed: list?.factors?.length ?? 0,
    });
  } catch (error) {
    console.error(
      'Error resetting 2FA:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to reset two-step login' },
      { status: 500 },
    );
  }
}
