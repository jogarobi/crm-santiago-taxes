import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { cache } from 'react';
import type { Database } from '@/db/db.types';

// Define all available resources and actions
export type Resource =
  | 'client'
  | 'appointment'
  | 'payment'
  | 'report'
  | 'staff'
  | 'task'
  | 'business'
  | 'note'
  | 'service'
  | 'case'
  | 'login';

export type Action =
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'cancel'
  | 'refund'
  | 'export'
  | 'reveal';

export type Role = 'owner' | 'admin' | 'staff';

export type PermissionCheck = Partial<Record<Resource, Action[]>>;

// Default permissions for each role
const DEFAULT_PERMISSIONS: Record<Role, PermissionCheck> = {
  owner: {
    client: ['create', 'read', 'update', 'delete'],
    appointment: ['create', 'read', 'update', 'delete', 'cancel'],
    payment: ['create', 'read', 'refund'],
    report: ['read', 'export'],
    staff: ['create', 'read', 'update', 'delete'],
    task: ['create', 'read', 'update', 'delete'],
    business: ['create', 'read', 'update', 'delete'],
    note: ['create', 'read', 'update', 'delete'],
    service: ['create', 'read', 'update', 'delete'],
    case: ['create', 'read', 'update', 'delete'],
    login: ['create', 'read', 'update', 'delete', 'reveal'],
  },
  admin: {
    client: ['create', 'read', 'update', 'delete'],
    appointment: ['create', 'read', 'update', 'delete', 'cancel'],
    payment: ['create', 'read'],
    report: ['read', 'export'],
    staff: ['read'],
    task: ['create', 'read', 'update', 'delete'],
    business: ['create', 'read', 'update', 'delete'],
    note: ['create', 'read', 'update', 'delete'],
    service: ['create', 'read', 'update', 'delete'],
    case: ['create', 'read', 'update', 'delete'],
    login: ['create', 'read', 'update', 'delete', 'reveal'],
  },
  staff: {
    client: ['read'],
    appointment: ['create', 'read', 'update'],
    payment: ['read'],
    report: ['read'],
    staff: ['read'],
    task: ['create', 'read', 'update'],
    business: ['read'],
    note: ['create', 'read', 'update'],
    service: ['read'],
    case: ['create', 'read', 'update'],
    login: ['read'],
  },
};

/**
 * Two-factor login is required unless MFA_REQUIRED=false is set (an
 * emergency switch, e.g. if TOTP is disabled in the Supabase project).
 */
export function isMfaRequired(): boolean {
  return process.env.MFA_REQUIRED !== 'false';
}

function parseRole(value: unknown): Role | null {
  if (typeof value === 'string') {
    const role = value.toLowerCase();
    if (role === 'owner' || role === 'admin' || role === 'staff') {
      return role;
    }
  }
  return null;
}

// cache() deduplicates calls within a single request — avoids redundant auth
// lookups when getSession() is called from requireAuth(), getUserRole(), etc.
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  // Two-factor login: a session only counts once the second factor is
  // verified (AAL2). Pages are redirected by the proxy; API routes get 401.
  if (isMfaRequired()) {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== 'aal2') return null;
  }

  const appMetadata = user.app_metadata ?? {};
  const userMetadata = user.user_metadata ?? {};

  // Role lives only in app_metadata, which only the service role can write
  // (set on staff creation). Never read it from user_metadata: users can edit
  // that themselves.
  let role = parseRole(appMetadata.role);
  if (!role) {
    // No role assigned. Only accounts linked to a Staff record get in (as
    // staff); anything else, e.g. someone who signed themselves up, is not
    // a CRM user.
    const { data: staff } = await supabaseAdmin
      .from('Staff')
      .select('id')
      .or(
        user.email
          ? `userId.eq.${user.id},email.eq."${user.email.toLowerCase().replace(/"/g, '')}"`
          : `userId.eq.${user.id}`
      )
      .limit(1)
      .maybeSingle();
    if (!staff) return null;
    role = 'staff';
  }

  return {
    user: {
      id: user.id,
      email: user.email ?? '',
      name:
        (userMetadata.name as string | undefined) ??
        (userMetadata.full_name as string | undefined) ??
        user.email ??
        '',
    },
    role,
  };
});

export async function requireAuth() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  return session;
}

export async function requireGuest() {
  const session = await getSession();

  if (session) {
    redirect('/');
  }
}

function checkPermissions(role: Role, permissions: PermissionCheck): boolean {
  for (const [resource, actions] of Object.entries(permissions)) {
    if (!actions || actions.length === 0) continue;

    const resourcePerms = DEFAULT_PERMISSIONS[role][resource as Resource];
    for (const action of actions) {
      if (!resourcePerms?.includes(action as Action)) return false;
    }
  }

  return true;
}

/**
 * Returns the best available identifier for the current user (email, then name, then fallback).
 */
export function actorFromSession(session: {
  user: { email?: string | null; name?: string | null };
}): string {
  return session.user.email || session.user.name || 'unknown';
}

/**
 * Require specific permissions or redirect to 403
 */
export async function requirePermission(permissions: PermissionCheck) {
  const session = await requireAuth();
  const userRole = session.role;

  if (!checkPermissions(userRole, permissions)) {
    redirect('/403');
  }

  return { session, role: userRole };
}

export type ApiPermissionResult =
  | {
      ok: true;
      session: NonNullable<Awaited<ReturnType<typeof getSession>>>;
      role: Role;
    }
  | { ok: false; response: NextResponse };

/**
 * API-route variant of requirePermission. Returns a JSON 401/403 response
 * instead of calling redirect(), which throws and turns into a 500 inside the
 * usual try/catch in route handlers.
 *
 *   const auth = await apiRequirePermission({ task: ['read'] });
 *   if (!auth.ok) return auth.response;
 */
export async function apiRequirePermission(
  permissions: PermissionCheck,
): Promise<ApiPermissionResult> {
  const session = await getSession();

  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  if (!checkPermissions(session.role, permissions)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Forbidden', message: 'Insufficient permissions' },
        { status: 403 },
      ),
    };
  }

  return { ok: true, session, role: session.role };
}

export type CurrentStaff = Database['public']['Tables']['Staff']['Row'];

type SessionUser = { id: string; email: string };

/**
 * Resolves the Staff record for an auth user: by linked userId first, then by
 * email (case-insensitive exact match), since a Staff row's userId may be
 * unset or stale. Returns null when no row matches.
 *
 * Pass the session when the caller already has it. React's cache() does not
 * memoize in route handlers, so this saves a second auth lookup there.
 */
export async function getCurrentStaff(
  session?: { user: SessionUser } | null,
): Promise<CurrentStaff | null> {
  const current = session ?? (await getSession());
  if (!current) return null;

  const { data: byUserId, error: userIdError } = await supabaseAdmin
    .from('Staff')
    .select('*')
    .eq('userId', current.user.id)
    .maybeSingle();
  if (userIdError) throw userIdError;
  if (byUserId) return byUserId;

  if (!current.user.email) return null;

  // ilike without wildcards is a case-insensitive exact match. Escape the
  // LIKE metacharacters so an email like a_b@x.com doesn't match axb@x.com.
  const emailPattern = current.user.email.replace(/[\\%_]/g, '\\$&');
  const { data: byEmail, error: emailError } = await supabaseAdmin
    .from('Staff')
    .select('*')
    .ilike('email', emailPattern)
    .maybeSingle();
  if (emailError) throw emailError;

  return byEmail ?? null;
}

/**
 * Check if user has specific permissions (returns boolean)
 */
export async function hasPermission(
  permissions: PermissionCheck,
): Promise<boolean> {
  const session = await getSession();

  if (!session) {
    return false;
  }

  return checkPermissions(session.role, permissions);
}

/**
 * Get all permissions for a role from the in-code permission matrix.
 */
export async function getRolePermissions(role: Role): Promise<PermissionCheck> {
  return DEFAULT_PERMISSIONS[role];
}
