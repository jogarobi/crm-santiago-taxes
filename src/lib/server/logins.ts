import 'server-only';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory } from '@/lib/history';
import { decrypt, encrypt } from '@/lib/encrypt';
import type { Database } from '@/db/db.types';

type LoginUpdate = Database['public']['Tables']['Logins']['Update'];

/** Who a stored login belongs to: a client or a business. */
export type LoginOwner =
  { kind: 'client'; id: number } | { kind: 'business'; id: number };

type LoginRow = {
  id: number;
  clientId: number | null;
  businessId: number | null;
  label: string;
  username: string;
  url: string | null;
  note: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
  Businesses?: { name: string } | null;
};

const SELECT =
  'id, clientId, businessId, label, username, url, note, createdAt, createdBy, updatedAt, updatedBy, Businesses(name)';

function ownerColumn(owner: LoginOwner) {
  return owner.kind === 'client' ? 'clientId' : 'businessId';
}

// History goes to the owner's timeline (client or business).
function historyTarget(owner: LoginOwner) {
  return owner.kind === 'client'
    ? { clientId: owner.id }
    : { businessId: owner.id };
}

// DB column is `note` (singular); the API contract uses `notes`.
function mapLogin(r: LoginRow) {
  return {
    id: r.id,
    accountId: r.clientId,
    businessId: r.businessId,
    businessName: r.Businesses?.name ?? null,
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

function invalidId() {
  return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
}

function notFound() {
  return NextResponse.json({ error: 'Login not found' }, { status: 404 });
}

async function ownerExists(owner: LoginOwner): Promise<boolean> {
  const table = owner.kind === 'client' ? 'Clients' : 'Businesses';
  const { data, error } = await supabaseAdmin
    .from(table)
    .select('id')
    .eq('id', owner.id)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function listLogins(owner: LoginOwner) {
  try {
    const auth = await apiRequirePermission({ login: ['read'] });
    if (!auth.ok) return auth.response;
    if (isNaN(owner.id)) return invalidId();

    let query = supabaseAdmin.from('Logins').select(SELECT).order('label');

    if (owner.kind === 'client') {
      // A person's tab also lists the logins of the businesses they're
      // linked to, so business credentials are reachable from either side.
      const { data: links, error: linksError } = await supabaseAdmin
        .from('ClientBusiness')
        .select('businessId')
        .eq('clientId', owner.id);
      if (linksError) throw linksError;

      const businessIds = (links ?? []).map((l) => l.businessId);
      query =
        businessIds.length > 0
          ? query.or(
              `clientId.eq.${owner.id},businessId.in.(${businessIds.join(',')})`,
            )
          : query.eq('clientId', owner.id);
    } else {
      query = query.eq('businessId', owner.id);
    }

    const { data, error } = await query;

    if (error) throw error;
    return NextResponse.json((data ?? []).map(mapLogin));
  } catch (error) {
    console.error(
      'Error fetching logins:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to fetch logins' },
      { status: 500 },
    );
  }
}

export async function createLogin(owner: LoginOwner, request: Request) {
  try {
    const auth = await apiRequirePermission({ login: ['create'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;
    if (isNaN(owner.id)) return invalidId();

    const body = await request.json();
    if (!body.label || !body.username || !body.password) {
      return NextResponse.json(
        { error: 'Missing required fields: label, username, password' },
        { status: 400 },
      );
    }

    if (!(await ownerExists(owner))) {
      return NextResponse.json(
        {
          error:
            owner.kind === 'client'
              ? 'Account not found'
              : 'Business not found',
        },
        { status: 404 },
      );
    }

    const { data, error } = await supabaseAdmin
      .from('Logins')
      .insert({
        ...(owner.kind === 'client'
          ? { clientId: owner.id }
          : { businessId: owner.id }),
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
      ...historyTarget(owner),
      category: 'system',
      title: `Login added: ${data.label}`,
      entity: 'login',
      entityId: data.id,
    });

    return NextResponse.json(mapLogin(data), { status: 201 });
  } catch (error) {
    console.error(
      'Error creating login:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to create login' },
      { status: 500 },
    );
  }
}

export async function updateLogin(
  owner: LoginOwner,
  loginId: number,
  request: Request,
) {
  try {
    const auth = await apiRequirePermission({ login: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;
    if (isNaN(owner.id) || isNaN(loginId)) return invalidId();

    const body = await request.json();
    const updateData: LoginUpdate = {
      updatedBy: session.user.id,
      updatedAt: new Date().toISOString(),
    };
    if (body.label !== undefined) updateData.label = body.label;
    if (body.username !== undefined) updateData.username = body.username;
    if (body.password) updateData.password = encrypt(body.password);
    if (body.url !== undefined) updateData.url = body.url || null;
    if (body.notes !== undefined) updateData.note = body.notes || null;

    const { data, error } = await supabaseAdmin
      .from('Logins')
      .update(updateData)
      .eq('id', loginId)
      .eq(ownerColumn(owner), owner.id)
      .select(SELECT)
      .maybeSingle();

    if (error) throw error;
    if (!data) return notFound();

    // Label only: never put usernames or passwords in history.
    await logHistory({
      session,
      ...historyTarget(owner),
      category: 'system',
      title: body.password
        ? `Login password changed: ${data.label}`
        : `Login updated: ${data.label}`,
      entity: 'login',
      entityId: data.id,
    });

    return NextResponse.json(mapLogin(data));
  } catch (error) {
    console.error(
      'Error updating login:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to update login' },
      { status: 500 },
    );
  }
}

export async function deleteLogin(owner: LoginOwner, loginId: number) {
  try {
    const auth = await apiRequirePermission({ login: ['delete'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;
    if (isNaN(owner.id) || isNaN(loginId)) return invalidId();

    const { data: existing, error } = await supabaseAdmin
      .from('Logins')
      .delete()
      .eq('id', loginId)
      .eq(ownerColumn(owner), owner.id)
      .select('id, label')
      .maybeSingle();

    if (error) throw error;
    if (!existing) return notFound();

    await logHistory({
      session,
      ...historyTarget(owner),
      category: 'system',
      title: `Login removed: ${existing.label}`,
      entity: 'login',
      entityId: existing.id,
    });

    return NextResponse.json({ message: 'Login deleted successfully' });
  } catch (error) {
    console.error(
      'Error deleting login:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to delete login' },
      { status: 500 },
    );
  }
}

/**
 * Decrypts one stored password. Needs `login: reveal` (owner and staff) plus
 * a fresh check of the caller's own password, and logs the reveal to history.
 */
export async function revealLogin(
  owner: LoginOwner,
  loginId: number,
  request: Request,
) {
  try {
    if (isNaN(owner.id) || isNaN(loginId)) return invalidId();

    const body = await request.json();
    if (!body.password) {
      return NextResponse.json(
        { error: 'Password is required' },
        { status: 400 },
      );
    }

    const auth = await apiRequirePermission({ login: ['reveal'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;
    if (!session.user.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Re-verify the current user's password using a throwaway client so we
    // don't disturb the active session cookies.
    const verifier = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const { error: signInError } = await verifier.auth.signInWithPassword({
      email: session.user.email,
      password: body.password,
    });

    if (signInError) {
      return NextResponse.json(
        { error: 'Incorrect password' },
        { status: 403 },
      );
    }

    const { data: loginRecord, error } = await supabaseAdmin
      .from('Logins')
      .select('password, label')
      .eq('id', loginId)
      .eq(ownerColumn(owner), owner.id)
      .maybeSingle();

    if (error) throw error;
    if (!loginRecord) return notFound();

    const password = decrypt(loginRecord.password);

    // Audit trail: who revealed which login, and when (never the password).
    await logHistory({
      session,
      ...historyTarget(owner),
      category: 'system',
      title: `Password revealed: ${loginRecord.label}`,
      entity: 'login',
      entityId: loginId,
    });

    return NextResponse.json({ password });
  } catch (error) {
    // Never log the error object here: it could carry decrypted data.
    console.error(
      'Error revealing login password:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Failed to reveal password' },
      { status: 500 },
    );
  }
}
