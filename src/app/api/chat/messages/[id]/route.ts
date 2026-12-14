import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  MAX_BODY,
  badRequest,
  chatRpcError,
  loadMessage,
  parseId,
  requireChat,
} from '@/lib/server/chat';

type Params = { params: Promise<{ id: string }> };

const messageNotFound = () =>
  NextResponse.json({ error: 'Message not found' }, { status: 404 });

const editSchema = z.object({ body: z.string().trim().min(1).max(MAX_BODY) });

/**
 * PATCH /api/chat/messages/[id] { body }: edit your own message. The database
 * function checks ownership and membership in the same transaction.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;

    const id = parseId((await params).id);
    if (!id) return messageNotFound();

    const parsed = editSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest('Invalid message');

    const { error } = await supabaseAdmin.rpc('chat_edit_message', {
      p_message_id: id,
      p_staff_id: auth.me.id,
      p_body: parsed.data.body,
    });
    if (error) {
      const handled = chatRpcError(error, messageNotFound);
      if (handled) return handled;
      throw error;
    }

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
 * DELETE /api/chat/messages/[id]: delete your own message. Its text and links
 * are removed in one transaction; the row stays as "message deleted".
 */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;

    const id = parseId((await params).id);
    if (!id) return messageNotFound();

    const { error } = await supabaseAdmin.rpc('chat_delete_message', {
      p_message_id: id,
      p_staff_id: auth.me.id,
    });
    if (error) {
      const handled = chatRpcError(error, messageNotFound);
      if (handled) return handled;
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting chat message:', error);
    return NextResponse.json(
      { error: 'Failed to delete message' },
      { status: 500 },
    );
  }
}
