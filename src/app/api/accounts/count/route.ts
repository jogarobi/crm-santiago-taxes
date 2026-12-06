import { NextResponse } from 'next/server';
import {apiRequirePermission} from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const auth = await apiRequirePermission({ client: ['read'] });
    if (!auth.ok) return auth.response;

    const { count, error } = await supabaseAdmin
      .from('Clients')
      .select('id', { count: 'exact', head: true });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      count: count ?? 0,
    });
  } catch (error) {
    console.error('Error fetching client count:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch client count',
      },
      { status: 500 }
    );
  }
}
