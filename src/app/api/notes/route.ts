import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { insertHistory, summarize } from '@/lib/history';
import { mapNote } from '@/lib/server/notes';

export async function GET(request: Request) {
  try {
    const auth = await apiRequirePermission({ note: ['read'] });
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get('accountId');
    const businessId = searchParams.get('businessId');
    const search = searchParams.get('search');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = parseInt(searchParams.get('offset') || '0');

    if (!accountId && !businessId) {
      return NextResponse.json(
        { error: 'Either accountId or businessId query parameter is required' },
        { status: 400 }
      );
    }

    let query = supabaseAdmin
      .from('Activities')
      .select('*', { count: 'exact' })
      .eq('category', 'note');

    if (accountId) {
      const accountIdInt = parseInt(accountId);
      if (isNaN(accountIdInt))
        return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 });
      query = query.eq('clientId', accountIdInt);
    }

    if (businessId) {
      const businessIdInt = parseInt(businessId);
      if (isNaN(businessIdInt))
        return NextResponse.json({ error: 'Invalid business ID' }, { status: 400 });
      query = query.eq('businessId', businessIdInt);
    }

    if (search && search.trim())
      query = query.ilike(
        'body',
        `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`
      );
    if (dateFrom) query = query.gte('occurredAt', dateFrom);
    if (dateTo) query = query.lte('occurredAt', dateTo);

    const { data, error, count } = await query
      .order('occurredAt', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    const notes = (data ?? []).map(mapNote);
    const total = count ?? 0;

    return NextResponse.json({
      success: true,
      notes,
      count: notes.length,
      total,
      hasMore: offset + notes.length < total,
    });
  } catch (error) {
    console.error('Error fetching notes:', error);
    return NextResponse.json({ error: 'Failed to fetch notes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await apiRequirePermission({ note: ['create'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json();

    if (!body.content) {
      return NextResponse.json(
        { error: 'Missing required field: content' },
        { status: 400 }
      );
    }

    if (!body.accountId && !body.businessId) {
      return NextResponse.json(
        { error: 'Either accountId or businessId is required' },
        { status: 400 }
      );
    }

    if (body.accountId && isNaN(Number(body.accountId)))
      return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 });
    if (body.businessId && isNaN(Number(body.businessId)))
      return NextResponse.json({ error: 'Invalid business ID' }, { status: 400 });

    const data = await insertHistory({
      session,
      clientId: body.accountId ? parseInt(body.accountId) : null,
      businessId: body.businessId ? parseInt(body.businessId) : null,
      category: 'note',
      title: summarize(String(body.content)),
      body: String(body.content),
    });

    return NextResponse.json(mapNote(data), { status: 201 });
  } catch (error) {
    console.error('Error creating note:', error);
    return NextResponse.json({ error: 'Failed to create note' }, { status: 500 });
  }
}
