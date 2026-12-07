import { NextResponse } from 'next/server';
import { z } from 'zod';
import { apiRequirePermission } from '@/lib/auth-utils';
import {
  linkBusinessToSquare,
  SquareLinkError,
  unlinkBusinessFromSquare,
} from '@/lib/server/square-customers';

type Params = { params: Promise<{ businessId: string }> };

async function parseId(params: Params['params']): Promise<number | null> {
  const id = Number((await params).businessId);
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

/** POST /api/businesses/[businessId]/square/link { squareCustomerId } */
export async function POST(request: Request, { params }: Params) {
  const auth = await apiRequirePermission({ business: ['update'] });
  if (!auth.ok) return auth.response;
  const id = await parseId(params);
  if (!id) {
    return NextResponse.json({ error: 'Invalid business ID' }, { status: 400 });
  }
  const parsed = linkSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'squareCustomerId is required' },
      { status: 400 },
    );
  }
  try {
    await linkBusinessToSquare({
      businessId: id,
      squareCustomerId: parsed.data.squareCustomerId,
      session: auth.session,
      source: 'linked by hand',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error, 'linking Square customer');
  }
}

/** DELETE /api/businesses/[businessId]/square/link */
export async function DELETE(_request: Request, { params }: Params) {
  const auth = await apiRequirePermission({ business: ['update'] });
  if (!auth.ok) return auth.response;
  const id = await parseId(params);
  if (!id) {
    return NextResponse.json({ error: 'Invalid business ID' }, { status: 400 });
  }
  try {
    await unlinkBusinessFromSquare({ businessId: id, session: auth.session });
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error, 'unlinking Square customer');
  }
}
