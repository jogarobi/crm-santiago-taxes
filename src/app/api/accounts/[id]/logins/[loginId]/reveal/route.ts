import { revealLogin } from '@/lib/server/logins';

type Ctx = { params: Promise<{ id: string; loginId: string }> };

export async function POST(request: Request, { params }: Ctx) {
  const { id, loginId } = await params;
  return revealLogin(
    { kind: 'client', id: parseInt(id) },
    parseInt(loginId),
    request,
  );
}
