import { deleteLogin, updateLogin } from '@/lib/server/logins';

type Ctx = { params: Promise<{ businessId: string; loginId: string }> };

export async function PUT(request: Request, { params }: Ctx) {
  const { businessId, loginId } = await params;
  return updateLogin(
    { kind: 'business', id: parseInt(businessId) },
    parseInt(loginId),
    request,
  );
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { businessId, loginId } = await params;
  return deleteLogin(
    { kind: 'business', id: parseInt(businessId) },
    parseInt(loginId),
  );
}
