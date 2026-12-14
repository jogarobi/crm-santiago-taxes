import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  MAX_GROUP_TITLE,
  badRequest,
  getMembership,
  loadConversation,
  notFound,
  parseId,
  requireChat,
} from '@/lib/server/chat';

type Params = { params: Promise<{ id: string }> };

/** GET /api/chat/conversations/[id]: one conversation with its members. */
export async function GET(_request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['read']);
    if (!auth.ok) return auth.response;

    const id = parseId((await params).id);
    if (!id) return notFound();

    const conversation = await loadConversation(id, auth.me.id);
    if (!conversation) return notFound();
    return NextResponse.json({ conversation });
  } catch (error) {
    console.error('Error loading conversation:', error);
    return NextResponse.json(
      { error: 'Failed to load conversation' },
      { status: 500 },
    );
  }
}

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_GROUP_TITLE).optional(),
    muted: z.boolean().optional(),
  })
  .refine((v) => v.title !== undefined || v.muted !== undefined);

/**
 * PATCH /api/chat/conversations/[id] { title?, muted? }
 * title renames a group (any member). muted only affects the caller.
 */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;
    const { me } = auth;

    const id = parseId((await params).id);
    if (!id) return notFound();
    const membership = await getMembership(id, me.id);
    if (!membership) return notFound();

    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest('Invalid request');
    const { title, muted } = parsed.data;

    if (title !== undefined) {
      if (membership.conversation.kind !== 'group') {
        return badRequest('Only groups can be renamed');
      }
      if (title !== membership.conversation.title) {
        const { error } = await supabaseAdmin
          .from('Conversations')
          .update({ title })
          .eq('id', id);
        if (error) throw error;
        const name = `${me.firstName} ${me.lastName}`.trim();
        const { error: msgError } = await supabaseAdmin
          .from('ChatMessages')
          .insert({
            conversationId: id,
            senderStaffId: me.id,
            kind: 'system',
            body: `${name} renamed the group to "${title}"`,
          });
        if (msgError) throw msgError;
      }
    }

    if (muted !== undefined) {
      const { error } = await supabaseAdmin
        .from('ConversationMembers')
        .update({ mutedAt: muted ? new Date().toISOString() : null })
        .eq('conversationId', id)
        .eq('staffId', me.id);
      if (error) throw error;
    }

    const conversation = await loadConversation(id, me.id);
    return NextResponse.json({ conversation });
  } catch (error) {
    console.error('Error updating conversation:', error);
    return NextResponse.json(
      { error: 'Failed to update conversation' },
      { status: 500 },
    );
  }
}
