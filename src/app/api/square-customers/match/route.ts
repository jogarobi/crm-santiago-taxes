import { NextResponse } from 'next/server';
import { apiRequirePermission, getCurrentStaff } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { computeSquareMatches } from '@/lib/server/square-match';

// Lists every Square customer (about 100 pages), which takes a while.
export const maxDuration = 300;

/**
 * POST /api/square-customers/match { apply?: boolean }
 * Owner only. Without apply, returns what a run would do. With apply, links
 * unique matches and stores the rest for review.
 */
export async function POST(request: Request) {
  const auth = await apiRequirePermission({ client: ['update'] });
  if (!auth.ok) return auth.response;
  if (auth.role !== 'owner') {
    return NextResponse.json(
      { error: 'Only owners can match Square customers' },
      { status: 403 },
    );
  }
  const body = await request.json().catch(() => ({}));
  const apply = body?.apply === true;

  try {
    const { rows, summary } = await computeSquareMatches();
    if (!apply)
      return NextResponse.json({ success: true, applied: false, summary });

    const me = await getCurrentStaff(auth.session);
    const { data, error } = await supabaseAdmin.rpc('apply_square_matches', {
      p_actor_uid: auth.session.user.id,
      p_actor_staff: me?.id ?? null,
      p_rows: rows,
    });
    if (error) throw error;
    const result = data?.[0] ?? {
      linked: 0,
      ambiguous: 0,
      appointments_linked: 0,
    };
    return NextResponse.json({
      success: true,
      applied: true,
      summary,
      linked: result.linked,
      ambiguous: result.ambiguous,
      appointmentsLinked: result.appointments_linked,
    });
  } catch (error) {
    console.error(
      'Error matching Square customers:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Matching Square customers failed. Try again.' },
      { status: 500 },
    );
  }
}
