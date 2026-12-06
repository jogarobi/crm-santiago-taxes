import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { logHistory } from '@/lib/history';
import type { Database } from '@/db/db.types';

type ContactUpdate = Database['public']['Tables']['Contacts']['Update'];

function contactLabel(type: string): string {
  return type.toLowerCase().includes('email') ? 'Email' : 'Phone number';
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; contactId: string }> },
) {
  try {
    const auth = await apiRequirePermission({ client: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id, contactId } = await params;
    const accountId = parseInt(id);
    const contactIdInt = parseInt(contactId);
    const body = await request.json();

    if (isNaN(accountId) || isNaN(contactIdInt)) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    const updateData: ContactUpdate = {
      updatedBy: session.user.id,
      updatedAt: new Date().toISOString(),
    };
    if (body.contactType !== undefined)
      updateData.contactType = body.contactType;
    if (body.contactValue !== undefined)
      updateData.contactValue = body.contactValue;

    const { data, error } = await supabaseAdmin
      .from('Contacts')
      .update(updateData)
      .eq('id', contactIdInt)
      .eq('clientId', accountId)
      .select()
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    await logHistory({
      session,
      clientId: accountId,
      category: 'system',
      title: `${contactLabel(data.contactType)} updated`,
      entity: 'contact',
      entityId: data.id,
    });

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating contact:', error);
    return NextResponse.json(
      { error: 'Failed to update contact' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; contactId: string }> },
) {
  try {
    const auth = await apiRequirePermission({ client: ['delete'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id, contactId } = await params;
    const accountId = parseInt(id);
    const contactIdInt = parseInt(contactId);

    if (isNaN(accountId) || isNaN(contactIdInt)) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Contacts')
      .select('id, contactType')
      .eq('id', contactIdInt)
      .eq('clientId', accountId)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    const { error } = await supabaseAdmin
      .from('Contacts')
      .delete()
      .eq('id', contactIdInt)
      .eq('clientId', accountId);

    if (error) throw error;

    await logHistory({
      session,
      clientId: accountId,
      category: 'system',
      title: `${contactLabel(existing.contactType)} removed`,
      entity: 'contact',
      entityId: existing.id,
    });

    return NextResponse.json({ message: 'Contact deleted successfully' });
  } catch (error) {
    console.error('Error deleting contact:', error);
    return NextResponse.json(
      { error: 'Failed to delete contact' },
      { status: 500 },
    );
  }
}
