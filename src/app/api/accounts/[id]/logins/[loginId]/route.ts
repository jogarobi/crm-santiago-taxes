import { deleteLogin, updateLogin } from '@/lib/server/logins';

type Ctx = { params: Promise<{ id: string; loginId: string }> };

export async function PUT(request: Request, { params }: Ctx) {
  const { id, loginId } = await params;
  return updateLogin(
    { kind: 'client', id: parseInt(id) },
    parseInt(loginId),
    request,
  );
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { id, loginId } = await params;
  return deleteLogin({ kind: 'client', id: parseInt(id) }, parseInt(loginId));
}
