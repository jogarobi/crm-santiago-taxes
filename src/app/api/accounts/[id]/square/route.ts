import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import {
  ensureSquareCustomer,
  SquareLinkError,
} from '@/lib/server/square-customers';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/accounts/[id]/square
 * Makes sure the client has a Square customer: reuses the linked one, links
 * a single existing customer with the same phone or email, or creates one.
 */
export async function POST(_request: Request, { params }: Params) {
  const auth = await apiRequirePermission({ client: ['update'] });
  if (!auth.ok) return auth.response;

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'Invalid client ID' }, { status: 400 });
  }

  try {
    const result = await ensureSquareCustomer(id, auth.session);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof SquareLinkError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    console.error(
      'Error creating Square customer:',
      error instanceof Error ? error.message : 'unknown error',
    );
    return NextResponse.json(
      { error: 'Could not create the customer in Square. Try again.' },
      { status: 502 },
    );
  }
}
