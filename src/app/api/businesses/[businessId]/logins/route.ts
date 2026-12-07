import { createLogin, listLogins } from '@/lib/server/logins';

type Ctx = { params: Promise<{ businessId: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const { businessId } = await params;
  return listLogins({ kind: 'business', id: parseInt(businessId) });
}

export async function POST(request: Request, { params }: Ctx) {
  const { businessId } = await params;
  return createLogin({ kind: 'business', id: parseInt(businessId) }, request);
}
