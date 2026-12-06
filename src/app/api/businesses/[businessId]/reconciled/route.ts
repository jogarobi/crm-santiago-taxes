import { NextResponse } from 'next/server';
import { format } from 'date-fns';
import { apiRequirePermission } from '@/lib/auth-utils';
import { logHistory } from '@/lib/history';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { parseMonth } from '@/lib/bookkeeping';

/**
 * PATCH /api/businesses/[businessId]/reconciled — { month: 'YYYY-MM' | null }
 * Sets how far the business's books are reconciled and logs it to history.
 * Uses case:update so bookkeepers (staff) can record their work.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const auth = await apiRequirePermission({ case: ['update'] });
    if (!auth.ok) return auth.response;

    const { businessId } = await params;
    const id = Number(businessId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: 'Invalid business ID' },
        { status: 400 },
      );
    }

    const body = await request.json();
    const month: unknown = body.month;
    if (
      month !== null &&
      (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    ) {
      return NextResponse.json(
        { error: 'month must be YYYY-MM or null' },
        { status: 400 },
      );
    }
    const now = new Date();
    if (
      month &&
      parseMonth(month) > new Date(now.getFullYear(), now.getMonth(), 1)
    ) {
      return NextResponse.json(
        { error: "Can't reconcile a month that hasn't started" },
        { status: 400 },
      );
    }
    const value = month ? `${month}-01` : null;

    const { data: business, error } = await supabaseAdmin
      .from('Businesses')
      .update({ reconciledThrough: value })
      .eq('id', id)
      .select('id, reconciledThrough')
      .maybeSingle();
    if (error) throw error;
    if (!business)
      return NextResponse.json(
        { error: 'Business not found' },
        { status: 404 },
      );

    // Attach the entry to the open bookkeeping case, if there is one.
    const { data: services } = await supabaseAdmin
      .from('Services')
      .select('id')
      .ilike('name', '%bookkeeping%');
    const { data: openCase } = services?.length
      ? await supabaseAdmin
          .from('Cases')
          .select('id')
          .eq('businessId', id)
          .in(
            'serviceId',
            services.map((s) => s.id),
          )
          .is('closedAt', null)
          .limit(1)
          .maybeSingle()
      : { data: null };

    await logHistory({
      session: auth.session,
      businessId: id,
      caseId: openCase?.id ?? null,
      category: 'work',
      title: value
        ? `Books reconciled through ${format(parseMonth(value), 'MMMM yyyy')}`
        : 'Reconciliation date cleared',
      entity: 'business',
      entityId: id,
    });

    return NextResponse.json({ business });
  } catch (error) {
    console.error(
      'Error updating reconciliation:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to update reconciliation' },
      { status: 500 },
    );
  }
}
