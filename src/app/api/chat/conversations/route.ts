import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  MAX_GROUP_TITLE,
  activeStaffIds,
  badRequest,
  loadConversation,
  loadInbox,
  logChatError,
  requireChat,
} from '@/lib/server/chat';

/** GET /api/chat/conversations: my conversations, newest activity first. */
export async function GET() {
  try {
    const auth = await requireChat(['read']);
    if (!auth.ok) return auth.response;

    const conversations = await loadInbox(auth.me.id, auth.role);
    return NextResponse.json({ conversations });
  } catch (error) {
    logChatError('load inbox', error);
    return NextResponse.json(
      { error: 'Failed to load conversations' },
      { status: 500 },
    );
  }
}

const createSchema = z.object({
  memberStaffIds: z.array(z.number().int().positive()).min(1).max(50),
  title: z.string().trim().max(MAX_GROUP_TITLE).optional(),
});

/**
 * POST /api/chat/conversations { memberStaffIds, title? }
 * One other person: opens (or reuses) the direct chat. More: creates a group,
 * which needs a title.
 */
export async function POST(request: Request) {
  try {
    const auth = await requireChat(['create']);
    if (!auth.ok) return auth.response;
    const { me } = auth;

    const parsed = createSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest('Invalid request');

    const others = [...new Set(parsed.data.memberStaffIds)].filter(
      (id) => id !== me.id,
    );
    if (others.length === 0) return badRequest('Pick at least one person');

    const active = await activeStaffIds(others);
    if (others.some((id) => !active.has(id))) {
      return badRequest('Only active staff can be added');
    }

    let conversationId: number;
    // One other person is always the direct chat (a title is ignored).
    if (others.length === 1) {
      const { data, error } = await supabaseAdmin.rpc('chat_open_direct', {
        p_staff_id: me.id,
        p_other_staff_id: others[0],
      });
      if (error) throw error;
      conversationId = data;
    } else {
      const title = parsed.data.title;
      if (!title) return badRequest('A group needs a title');
      const { data, error } = await supabaseAdmin.rpc('chat_create_group', {
        p_staff_id: me.id,
        p_member_ids: others,
        p_title: title,
      });
      if (error) throw error;
      conversationId = data;
    }

    const conversation = await loadConversation(conversationId, me.id, auth.role);
    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    logChatError('create conversation', error);
    return NextResponse.json(
      { error: 'Failed to create conversation' },
      { status: 500 },
    );
  }
}
