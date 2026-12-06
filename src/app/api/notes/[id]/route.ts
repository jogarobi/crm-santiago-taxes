import { NextResponse } from 'next/server';
import { apiRequirePermission } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { summarize } from '@/lib/history';
import { mapNote } from '@/lib/server/notes';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ note: ['read'] });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const noteId = parseInt(id);

    if (isNaN(noteId)) {
      return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('Activities')
      .select('*')
      .eq('id', noteId)
      .eq('category', 'note')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    return NextResponse.json(mapNote(data));
  } catch (error) {
    console.error('Error fetching note:', error);
    return NextResponse.json({ error: 'Failed to fetch note' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ note: ['update'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await params;
    const noteId = parseInt(id);
    const body = await request.json();

    if (isNaN(noteId)) {
      return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('Activities')
      .update({
        body: body.content,
        title: summarize(String(body.content ?? '')),
        updatedBy: session.user.id,
        updatedAt: new Date().toISOString(),
      })
      .eq('id', noteId)
      .eq('category', 'note')
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    return NextResponse.json(mapNote(data));
  } catch (error) {
    console.error('Error updating note:', error);
    return NextResponse.json({ error: 'Failed to update note' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await apiRequirePermission({ note: ['delete'] });
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const noteId = parseInt(id);

    if (isNaN(noteId)) {
      return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('Activities')
      .select('id')
      .eq('id', noteId)
      .eq('category', 'note')
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    const { error } = await supabaseAdmin
      .from('Activities')
      .delete()
      .eq('id', noteId)
      .eq('category', 'note');

    if (error) throw error;

    return NextResponse.json(
      { message: 'Note deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error deleting note:', error);
    return NextResponse.json({ error: 'Failed to delete note' }, { status: 500 });
  }
}
