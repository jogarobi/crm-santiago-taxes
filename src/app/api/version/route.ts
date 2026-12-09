import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth-utils';

/**
 * GET /api/version — the deployment currently serving the app. Open tabs
 * compare it with the build they loaded to notice a new version.
 */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json(
    { deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? 'dev' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
