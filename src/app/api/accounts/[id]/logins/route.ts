import { createLogin, listLogins } from '@/lib/server/logins';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  return listLogins({ kind: 'client', id: parseInt(id) });
}

export async function POST(request: Request, { params }: Ctx) {
  const { id } = await params;
  return createLogin({ kind: 'client', id: parseInt(id) }, request);
}
