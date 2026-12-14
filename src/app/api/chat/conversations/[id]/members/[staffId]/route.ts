import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  badRequest,
  chatRpcError,
  getMembership,
  notFound,
  parseId,
  requireChat,
} from '@/lib/server/chat';

type Params = { params: Promise<{ id: string; staffId: string }> };

/**
 * DELETE /api/chat/conversations/[id]/members/[staffId]
 * Any member removes someone from a group. Your own id leaves the group.
 */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;
    const { me } = auth;

    const raw = await params;
    const id = parseId(raw.id);
    const staffId = parseId(raw.staffId);
    if (!id || !staffId) return notFound();

    const membership = await getMembership(id, me.id);
    if (!membership) return notFound();
    if (membership.conversation.kind !== 'group') {
      return badRequest('You can only leave or remove people from groups');
    }

    const { data: removed, error } = await supabaseAdmin.rpc(
      'chat_remove_member',
      { p_conversation_id: id, p_staff_id: me.id, p_member_id: staffId },
    );
    if (error) {
      const handled = chatRpcError(error);
      if (handled) return handled;
      throw error;
    }
    if (!removed) {
      return NextResponse.json(
        { error: 'Not a member of this group' },
        { status: 404 },
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing conversation member:', error);
    return NextResponse.json(
      { error: 'Failed to remove member' },
      { status: 500 },
    );
  }
}
