import { NextResponse } from 'next/server';
import { z } from 'zod';
import { exceedsLinkLimit } from '@/lib/chat-markup';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  MAX_BODY,
  canonicalizeBody,
  badRequest,
  chatRpcError,
  loadMessage,
  parseId,
  logChatError,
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
    // Only your own, not-deleted message (checked again, with membership and
    // the edit window, inside chat_edit_message).
    const { data: current, error: currentError } = await supabaseAdmin
      .from('ChatMessages')
      .select('conversationId, ChatMessageLinks(source)')
      .eq('id', id)
      .eq('senderStaffId', auth.me.id)
      .is('deletedAt', null)
      .maybeSingle();
    if (currentError) throw currentError;
    if (!current) return messageNotFound();

    // Same @ reference checks as sending. Inline links and mentions follow
    // the new text; attached records stay.
    const canonical = await canonicalizeBody(
      parsed.data.body,
      current.conversationId,
      auth.role,
    );
    if (!canonical.ok) return badRequest(canonical.error);
    if (!canonical.body.trim()) return badRequest('Message is empty');
    if (canonical.body.length > MAX_BODY) return badRequest('Message is too long');
    const attached = current.ChatMessageLinks.filter((link) => link.source === 'attached');
    if (exceedsLinkLimit(attached.length, canonical.inlineLinks.length)) {
      return badRequest('Too many linked records in one message');
    }

    const { error } = await supabaseAdmin.rpc('chat_edit_message', {
      p_message_id: id,
      p_staff_id: auth.me.id,
      p_body: canonical.body,
      p_inline_links: canonical.inlineLinks.map((l) => ({ ...l })),
      p_mentions: canonical.mentions,
    });
    if (error) {
      const handled = chatRpcError(error, messageNotFound);
      if (handled) return handled;
      throw error;
    }

    const message = await loadMessage(id, auth.role);
    return NextResponse.json({ message });
  } catch (error) {
    logChatError('edit message', error);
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
    logChatError('delete message', error);
    return NextResponse.json(
      { error: 'Failed to delete message' },
      { status: 500 },
    );
  }
}
