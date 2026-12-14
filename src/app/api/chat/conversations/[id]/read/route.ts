import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  badRequest,
  getMembership,
  notFound,
  parseId,
  requireChat,
} from '@/lib/server/chat';

type Params = { params: Promise<{ id: string }> };

const readSchema = z.object({ messageId: z.number().int().positive() });

/**
 * PUT /api/chat/conversations/[id]/read { messageId }
 * Marks the conversation read up to messageId. Never moves backwards.
 */
export async function PUT(request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['read']);
    if (!auth.ok) return auth.response;
    const { me } = auth;

    const id = parseId((await params).id);
    if (!id) return notFound();
    const membership = await getMembership(id, me.id);
    if (!membership) return notFound();

    const parsed = readSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest('Invalid request');
    const { messageId } = parsed.data;

    if (
      membership.lastReadMessageId != null &&
      membership.lastReadMessageId >= messageId
    ) {
      return NextResponse.json({ success: true });
    }

    const { data: message, error: messageError } = await supabaseAdmin
      .from('ChatMessages')
      .select('id')
      .eq('id', messageId)
      .eq('conversationId', id)
      .maybeSingle();
    if (messageError) throw messageError;
    if (!message) return badRequest('Message not in this conversation');

    const { error } = await supabaseAdmin
      .from('ConversationMembers')
      .update({ lastReadMessageId: messageId })
      .eq('conversationId', id)
      .eq('staffId', me.id)
      .is('leftAt', null)
      .or(`lastReadMessageId.is.null,lastReadMessageId.lt.${messageId}`);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error marking conversation read:', error);
    return NextResponse.json(
      { error: 'Failed to mark as read' },
      { status: 500 },
    );
  }
}
