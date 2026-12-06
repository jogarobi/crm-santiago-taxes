import { NextResponse } from 'next/server';
import {apiRequirePermission} from '@/lib/auth-utils';

// PUT /api/permissions/initialize - No-op kept for backwards compatibility.
// Role permissions are now defined by the in-code matrix in auth-utils, so there
// is nothing to seed in the database.
export async function PUT() {
  try {
    const auth = await apiRequirePermission({});
    if (!auth.ok) return auth.response;

    return NextResponse.json({
      success: true,
      message: 'Permissions are managed in code; nothing to initialize.',
    });
  } catch (error) {
    console.error('Error initializing permissions:', error);
    return NextResponse.json(
      { error: 'Failed to initialize permissions' },
      { status: 500 }
    );
  }
}
