import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory } from '@/lib/history';
import { encrypt } from '@/lib/encrypt';

type LoginRow = {
  id: number;
  clientId: number | null;
  label: string;
  username: string;
  url: string | null;
  note: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
};

// DB column is `note` (singular); the API contract uses `notes`.
function mapLogin(r: LoginRow) {
  return {
    id: r.id,
    accountId: r.clientId,
    label: r.label,
    username: r.username,
    url: r.url,
    notes: r.note,
    createdAt: r.createdAt,
    createdBy: r.createdBy,
    updatedAt: r.updatedAt,
    updatedBy: r.updatedBy,
  };
}

const SELECT =
  'id, clientId, label, username, url, note, createdAt, createdBy, updatedAt, updatedBy';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await apiRequirePermission({ login: ['read'] });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const accountId = parseInt(id);

    if (isNaN(accountId)) {
      return NextResponse.json(
        { error: 'Invalid account ID' },
        { status: 400 },
      );
    }

    const { data, error } = await supabaseAdmin
      .from('Logins')
      .select(SELECT)
      .eq('clientId', accountId);

    if (error) throw error;

    return NextResponse.json((data ?? []).map(mapLogin));
  } catch (error) {
    console.error('Error fetching client logins:', error);
    return NextResponse.json(
      { error: 'Failed to fetch logins' },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await apiRequirePermission({ login: ['create'] });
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

    if (!body.label || !body.username || !body.password) {
      return NextResponse.json(
        {
          error: 'Missing required fields: label, username, password',
        },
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
      .from('Logins')
      .insert({
        clientId: accountId,
        label: body.label,
        username: body.username,
        password: encrypt(body.password),
        url: body.url || null,
        note: body.notes || null,
        createdBy: session.user.id,
        createdAt: new Date().toISOString(),
      })
      .select(SELECT)
      .single();

    if (error) throw error;

    // Label only: never put usernames or passwords in history.
    await logHistory({
      session,
      clientId: accountId,
      category: 'system',
      title: `Login added: ${data.label}`,
      entity: 'login',
      entityId: data.id,
    });

    return NextResponse.json(mapLogin(data), { status: 201 });
  } catch (error) {
    console.error('Error creating client login:', error);
    return NextResponse.json(
      { error: 'Failed to create login' },
      { status: 500 },
    );
  }
}
