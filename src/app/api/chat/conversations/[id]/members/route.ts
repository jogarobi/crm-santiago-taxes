import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  activeStaffIds,
  badRequest,
  chatRpcError,
  getMembership,
  loadConversation,
  notFound,
  parseId,
  logChatError,
  requireChat,
} from '@/lib/server/chat';

type Params = { params: Promise<{ id: string }> };

const addSchema = z.object({
  staffIds: z.array(z.number().int().positive()).min(1).max(50),
});

/** POST /api/chat/conversations/[id]/members { staffIds }: any member adds people to a group. */
export async function POST(request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;
    const { me } = auth;

    const id = parseId((await params).id);
    if (!id) return notFound();
    const membership = await getMembership(id, me.id);
    if (!membership) return notFound();
    if (membership.conversation.kind !== 'group') {
      return badRequest('People can only be added to groups');
    }

    const parsed = addSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest('Invalid request');
    const ids = [...new Set(parsed.data.staffIds)];
    const active = await activeStaffIds(ids);
    if (ids.some((s) => !active.has(s))) {
      return badRequest('Only active staff can be added');
    }

    const { error } = await supabaseAdmin.rpc('chat_add_members', {
      p_conversation_id: id,
      p_staff_id: me.id,
      p_member_ids: ids,
    });
    if (error) {
      const handled = chatRpcError(error);
      if (handled) return handled;
      throw error;
    }

    const conversation = await loadConversation(id, me.id, auth.role);
    return NextResponse.json({ conversation });
  } catch (error) {
    logChatError('add members', error);
    return NextResponse.json(
      { error: 'Failed to add members' },
      { status: 500 },
    );
  }
}
