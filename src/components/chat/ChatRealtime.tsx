'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { useSessionUser } from '@/lib/use-session-user';
import { useCurrentStaff } from '@/hooks/use-staff';
import { chatKeys, fetchInbox, useInbox } from '@/hooks/use-chat';
import type {
  ChatConversation,
  ChatRealtimeEvent,
  ChatRealtimePayload,
} from '@/lib/types/chat';
import { useRouter } from 'next/navigation';
import {
  browserNotificationsOn,
  isViewing,
  openConversation,
  setChatNavigator,
} from './chat-state';

/** Polling interval for the inbox while the Realtime channel is down. */
const FALLBACK_POLL_MS = 60_000;

/**
 * Listens on the signed-in user's private Realtime topic and keeps chat
 * queries fresh. Events carry only ids; data is refetched through the API.
 * Shows a toast (and an opt-in browser notification when the tab is hidden)
 * for new messages in conversations that aren't muted or on screen.
 * Mounted once in the (app) layout.
 */
export function ChatRealtime() {
  const queryClient = useQueryClient();
  const session = useSessionUser();
  const { data: me } = useCurrentStaff();
  const meId = me?.id ?? null;
  const meIdRef = useRef(meId);
  useEffect(() => {
    meIdRef.current = meId;
  }, [meId]);
  const [connected, setConnected] = useState(false);
  const router = useRouter();

  // Lets toasts and notifications switch the /chat page's thread.
  useEffect(() => {
    setChatNavigator((id) => router.push(`/chat/${id}`));
    return () => setChatNavigator(null);
  }, [router]);

  // While the channel is down, poll the inbox so badges stay roughly right.
  useInbox({ refetchInterval: connected ? false : FALLBACK_POLL_MS });

  const uid = session?.user.id;

  useEffect(() => {
    if (!uid) return;
    const supabase = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const announce = async (payload: ChatRealtimePayload) => {
      if (!payload.messageId || isViewing(payload.conversationId)) return;
      let inbox: ChatConversation[];
      try {
        inbox = await queryClient.fetchQuery({
          queryKey: chatKeys.inbox(),
          queryFn: fetchInbox,
          staleTime: 0,
        });
      } catch {
        return;
      }
      const conversation = inbox.find((c) => c.id === payload.conversationId);
      const last = conversation?.lastMessage;
      // Muted conversations stay quiet unless the message @mentions me.
      if (
        !conversation ||
        (conversation.muted && !last?.mentionsMe) ||
        !last ||
        last.id !== payload.messageId ||
        last.kind !== 'message' ||
        last.senderStaffId === meIdRef.current ||
        isViewing(conversation.id)
      ) {
        return;
      }

      const from = last.senderName ?? 'Someone';
      const where = conversation.kind === 'group' ? conversation.title : null;
      const who = last.mentionsMe ? `${from} mentioned you` : from;
      const heading = where ? `${who} · ${where}` : who;

      toast(heading, {
        description: last.preview ?? undefined,
        action: {
          label: 'Open',
          onClick: () => openConversation(conversation.id),
        },
      });

      // Browser notifications show only the sender: never the message text,
      // and not the group name (it may name a client).
      if (document.visibilityState === 'hidden' && browserNotificationsOn()) {
        try {
          const n = new Notification(last.mentionsMe ? `${from} mentioned you` : from, {
            body: 'New message',
            tag: `chat-${conversation.id}`,
            icon: '/santiago-taxes-square-logo.png',
          });
          n.onclick = () => {
            window.focus();
            openConversation(conversation.id);
            n.close();
          };
        } catch {
          // Some browsers only allow notifications from a service worker.
        }
      }
    };

    const onEvent = (event: ChatRealtimeEvent, payload: ChatRealtimePayload) => {
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(payload.conversationId),
      });
      if (event === 'message.new') void announce(payload);
    };

    (async () => {
      // Private channels need the user's token on the socket first.
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase
        .channel(`chat:user:${uid}`, { config: { private: true } })
        .on('broadcast', { event: '*' }, (message) => {
          const payload = message.payload as ChatRealtimePayload | undefined;
          if (!payload?.conversationId) return;
          onEvent(message.event as ChatRealtimeEvent, payload);
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            setConnected(true);
            // Catch up on anything missed while disconnected.
            queryClient.invalidateQueries({ queryKey: chatKeys.all });
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            setConnected(false);
          }
        });
    })();

    return () => {
      cancelled = true;
      setConnected(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [uid, queryClient]);

  return null;
}
