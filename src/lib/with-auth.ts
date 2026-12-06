import { NextResponse } from 'next/server';
import {
  apiRequirePermission,
  getSession,
  hasPermission,
  type PermissionCheck,
} from '@/lib/auth-utils';

export type AuthSession = NonNullable<Awaited<ReturnType<typeof getSession>>>;

type AuthHandler = (
  req: Request,
  ctx: { session: AuthSession }
) => Promise<Response | NextResponse>;

type AuthWithPermissionsHandler = (
  req: Request,
  ctx: { session: AuthSession }
) => Promise<Response | NextResponse>;

export function withAuth(handler: AuthHandler) {
  return async (req: Request, context?: Record<string, unknown>) => {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return handler(req, { session, ...context });
  };
}

export function withPermissions(
  permissions: PermissionCheck,
  handler: AuthWithPermissionsHandler
) {
  return async (req: Request, context?: Record<string, unknown>) => {
    const auth = await apiRequirePermission(permissions);
    if (!auth.ok) return auth.response;

    return handler(req, { session: auth.session, ...context });
  };
}

export async function getAuthSession(): Promise<AuthSession | null> {
  return await getSession();
}

export async function checkPermission(
  permissions: PermissionCheck
): Promise<boolean> {
  return await hasPermission(permissions);
}
