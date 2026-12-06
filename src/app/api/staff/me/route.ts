import { NextResponse } from 'next/server';
import { getCurrentStaff, getSession } from '@/lib/auth-utils';

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const data = await getCurrentStaff(session);

    if (!data) {
      return NextResponse.json(
        { error: 'Staff record not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching current staff:', error);
    return NextResponse.json(
      { error: 'Failed to fetch staff record' },
      { status: 500 }
    );
  }
}
