import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  MAX_BODY,
  badRequest,
  getMembership,
  loadMessage,
  parseId,
  requireChat,
} from '@/lib/server/chat';

type Params = { params: Promise<{ id: string }> };

const messageNotFound = () =>
  NextResponse.json({ error: 'Message not found' }, { status: 404 });

/**
 * The caller's own, not-deleted message in a conversation they still belong
 * to. Null otherwise.
 */
async function ownMessage(messageId: number, staffId: number) {
  const { data, error } = await supabaseAdmin
    .from('ChatMessages')
    .select('id, conversationId, senderStaffId, kind, deletedAt')
    .eq('id', messageId)
    .maybeSingle();
  if (error) throw error;
  if (
    !data ||
    data.senderStaffId !== staffId ||
    data.kind !== 'message' ||
    data.deletedAt
  ) {
    return null;
  }
  if (!(await getMembership(data.conversationId, staffId))) return null;
  return data;
}

const editSchema = z.object({ body: z.string().trim().min(1).max(MAX_BODY) });

/** PATCH /api/chat/messages/[id] { body }: edit your own message. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;

    const id = parseId((await params).id);
    if (!id) return messageNotFound();
    if (!(await ownMessage(id, auth.me.id))) return messageNotFound();

    const parsed = editSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest('Invalid message');

    const { error } = await supabaseAdmin
      .from('ChatMessages')
      .update({ body: parsed.data.body, editedAt: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;

    const message = await loadMessage(id, auth.role);
    return NextResponse.json({ message });
  } catch (error) {
    console.error('Error editing chat message:', error);
    return NextResponse.json(
      { error: 'Failed to edit message' },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/chat/messages/[id]: delete your own message. The row stays as
 * "message deleted"; its text and links are removed.
 */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;

    const id = parseId((await params).id);
    if (!id) return messageNotFound();
    if (!(await ownMessage(id, auth.me.id))) return messageNotFound();

    const { error: linksError } = await supabaseAdmin
      .from('ChatMessageLinks')
      .delete()
      .eq('messageId', id);
    if (linksError) throw linksError;

    const { error } = await supabaseAdmin
      .from('ChatMessages')
      .update({ body: '', deletedAt: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting chat message:', error);
    return NextResponse.json(
      { error: 'Failed to delete message' },
      { status: 500 },
    );
  }
}
