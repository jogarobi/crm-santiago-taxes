import { NextResponse } from 'next/server';
import { z } from 'zod';
import { apiRequirePermission } from '@/lib/auth-utils';
import {
  linkClientToSquare,
  SquareLinkError,
  unlinkClientFromSquare,
} from '@/lib/server/square-customers';

type Params = { params: Promise<{ id: string }> };

async function parseId(params: Params['params']): Promise<number | null> {
  const id = Number((await params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function fail(error: unknown, what: string) {
  if (error instanceof SquareLinkError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }
  console.error(
    `Error ${what}:`,
    error instanceof Error ? error.message : 'unknown error',
  );
  return NextResponse.json({ error: `Failed ${what}` }, { status: 500 });
}

const linkSchema = z.object({ squareCustomerId: z.string().min(1).max(64) });

/** POST /api/accounts/[id]/square/link { squareCustomerId } */
export async function POST(request: Request, { params }: Params) {
  const auth = await apiRequirePermission({ client: ['update'] });
  if (!auth.ok) return auth.response;
  const id = await parseId(params);
  if (!id) {
    return NextResponse.json({ error: 'Invalid client ID' }, { status: 400 });
  }
  const parsed = linkSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'squareCustomerId is required' },
      { status: 400 },
    );
  }

  try {
    const result = await linkClientToSquare({
      clientId: id,
      squareCustomerId: parsed.data.squareCustomerId,
      session: auth.session,
      source: 'linked by hand',
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return fail(error, 'linking Square customer');
  }
}

/** DELETE /api/accounts/[id]/square/link */
export async function DELETE(_request: Request, { params }: Params) {
  const auth = await apiRequirePermission({ client: ['update'] });
  if (!auth.ok) return auth.response;
  const id = await parseId(params);
  if (!id) {
    return NextResponse.json({ error: 'Invalid client ID' }, { status: 400 });
  }

  try {
    await unlinkClientFromSquare({ clientId: id, session: auth.session });
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error, 'unlinking Square customer');
  }
}
