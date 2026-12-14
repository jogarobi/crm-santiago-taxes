import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { extractRefs } from '@/lib/chat-markup';
import type { ChatLinkType } from '@/lib/types/chat';
import {
  MAX_BODY,
  MAX_TOTAL_LINKS,
  mergeLinks,
  resolveLinks,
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
    const body = parsed.data.body;

    // Keep the links in step with the text: attached records stay, records
    // referenced inline follow the new text. (Ownership, membership and the
    // edit window are checked again inside chat_edit_message.)
    const { data: current, error: currentError } = await supabaseAdmin
      .from('ChatMessages')
      .select('body, ChatMessageLinks(entityType, entityId)')
      .eq('id', id)
      .eq('senderStaffId', auth.me.id)
      .is('deletedAt', null)
      .maybeSingle();
    if (currentError) throw currentError;
    if (!current) return messageNotFound();

    const oldInline = new Set(
      extractRefs(current.body).links.map((l) => `${l.entityType}:${l.entityId}`),
    );
    const attached = (current.ChatMessageLinks ?? [])
      .map((l) => ({
        entityType: l.entityType as ChatLinkType,
        entityId: l.entityId,
      }))
      .filter((l) => !oldInline.has(`${l.entityType}:${l.entityId}`));
    const newInline = extractRefs(body).links;
    const links = mergeLinks(attached, newInline);
    if (links.length > MAX_TOTAL_LINKS) {
      return badRequest('Too many linked records in one message');
    }
    if (newInline.length > 0) {
      const resolved = await resolveLinks(newInline, auth.role);
      if ([...resolved.values()].some((l) => !l.available)) {
        return badRequest('One of the linked records is unavailable');
      }
    }

    const { error } = await supabaseAdmin.rpc('chat_edit_message', {
      p_message_id: id,
      p_staff_id: auth.me.id,
      p_body: body,
      p_links: links.map((l) => ({ ...l })),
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
