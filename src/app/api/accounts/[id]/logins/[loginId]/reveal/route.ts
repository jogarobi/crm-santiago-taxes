import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { apiRequirePermission } from '@/lib/auth-utils';
import { logHistory } from '@/lib/history';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { decrypt } from '@/lib/encrypt';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; loginId: string }> },
) {
  try {
    const { id, loginId } = await params;
    const clientId = parseInt(id);
    const loginIdInt = parseInt(loginId);

    if (isNaN(clientId) || isNaN(loginIdInt)) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    const body = await request.json();
    if (!body.password) {
      return NextResponse.json(
        { error: 'Password is required' },
        { status: 400 },
      );
    }

    // Owners and admins only (login: reveal), plus a fresh password check.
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

    // Fetch and decrypt the stored credential.
    const { data: loginRecord, error } = await supabaseAdmin
      .from('Logins')
      .select('password, label')
      .eq('id', loginIdInt)
      .eq('clientId', clientId)
      .maybeSingle();

    if (error) throw error;

    if (!loginRecord) {
      return NextResponse.json({ error: 'Login not found' }, { status: 404 });
    }

    const password = decrypt(loginRecord.password);

    // Audit trail: who revealed which login, and when (never the password).
    await logHistory({
      session,
      clientId,
      category: 'system',
      title: `Password revealed: ${loginRecord.label}`,
      entity: 'login',
      entityId: loginIdInt,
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
