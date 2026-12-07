import { revealLogin } from '@/lib/server/logins';

type Ctx = { params: Promise<{ businessId: string; loginId: string }> };

export async function POST(request: Request, { params }: Ctx) {
  const { businessId, loginId } = await params;
  return revealLogin(
    { kind: 'business', id: parseInt(businessId) },
    parseInt(loginId),
    request,
  );
}
