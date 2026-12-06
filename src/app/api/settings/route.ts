import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getAppSettings } from '@/lib/server/settings';

/** GET /api/settings — app-wide settings. Any signed-in user can read them. */
export async function GET() {
  try {
    const auth = await apiRequirePermission({});
    if (!auth.ok) return auth.response;
    return NextResponse.json({ settings: await getAppSettings() });
  } catch (error) {
    console.error(
      'Error fetching settings:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to fetch settings' },
      { status: 500 },
    );
  }
}

/** PUT /api/settings — { stalledCaseDays? }. Owners and admins only. */
export async function PUT(request: Request) {
  try {
    const auth = await apiRequirePermission({});
    if (!auth.ok) return auth.response;
    if (auth.role !== 'owner' && auth.role !== 'admin') {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'Only owners and admins can change settings',
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    if (body.stalledCaseDays !== undefined) {
      const days = Number(body.stalledCaseDays);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        return NextResponse.json(
          { error: 'stalledCaseDays must be a whole number from 1 to 365' },
          { status: 400 },
        );
      }
      const { error } = await supabaseAdmin.from('AppSettings').upsert({
        key: 'stalledCaseDays',
        value: days,
        updatedAt: new Date().toISOString(),
        updatedBy: auth.session.user.id,
      });
      if (error) throw error;
    }

    return NextResponse.json({ settings: await getAppSettings() });
  } catch (error) {
    console.error(
      'Error updating settings:',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 },
    );
  }
}
