import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory } from '@/lib/history';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await apiRequirePermission({ client: ['read'] });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const accountId = parseInt(id);

    if (isNaN(accountId)) {
      return NextResponse.json(
        { error: 'Invalid account ID' },
        { status: 400 },
      );
    }

    const { data: account, error: accountError } = await supabaseAdmin
      .from('Clients')
      .select('id')
      .eq('id', accountId)
      .maybeSingle();

    if (accountError) throw accountError;
    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    const { data, error } = await supabaseAdmin
      .from('Contacts')
      .select('*')
      .eq('clientId', accountId);

    if (error) throw error;

    return NextResponse.json(data ?? []);
  } catch (error) {
    console.error('Error fetching account contacts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch account contacts' },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await apiRequirePermission({ client: ['create'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await params;
    const accountId = parseInt(id);
    const body = await request.json();

    if (isNaN(accountId)) {
      return NextResponse.json(
        { error: 'Invalid account ID' },
        { status: 400 },
      );
    }

    if (!body.contactType || !body.contactValue) {
      return NextResponse.json(
        {
          error: 'Missing required fields: contactType, contactValue',
        },
        { status: 400 },
      );
    }

    if (!['email', 'phone'].includes(body.contactType)) {
      return NextResponse.json(
        { error: 'contactType must be "email" or "phone"' },
        { status: 400 },
      );
    }

    const { data: account, error: accountError } = await supabaseAdmin
      .from('Clients')
      .select('id')
      .eq('id', accountId)
      .maybeSingle();

    if (accountError) throw accountError;
    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    const { data, error } = await supabaseAdmin
      .from('Contacts')
      .insert({
        clientId: accountId,
        contactType: body.contactType,
        contactValue: body.contactValue,
        createdBy: session.user.id,
        createdAt: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;

    await logHistory({
      session,
      clientId: accountId,
      category: 'system',
      title: `${body.contactType === 'email' ? 'Email' : 'Phone number'} added`,
      entity: 'contact',
      entityId: data.id,
    });

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('Error creating account contact:', error);
    return NextResponse.json(
      { error: 'Failed to create account contact' },
      { status: 500 },
    );
  }
}
