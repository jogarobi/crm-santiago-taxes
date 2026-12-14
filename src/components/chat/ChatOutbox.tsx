'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { chatKeys } from '@/hooks/use-chat';
import { outboxStore } from './chat-state';

const EMPTY: never[] = [];

/**
 * Sends queued chat messages one at a time, in order, independent of which
 * thread is on screen. Each message keeps its client key across retries, so
 * the server never stores it twice. Mounted once in the (app) layout.
 */
export function ChatOutbox() {
  const queryClient = useQueryClient();
  const items = useSyncExternalStore(
    outboxStore.subscribe,
    outboxStore.get,
    () => EMPTY,
  );
  const busy = useRef(false);

  useEffect(() => {
    if (busy.current) return;
    const next = items.find((m) => m.status === 'queued');
    if (!next) return;
    busy.current = true;
    outboxStore.update(next.clientKey, { status: 'sending' });

    (async () => {
      try {
        const response = await fetch(
          `/api/chat/conversations/${next.conversationId}/messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              body: next.body,
              clientKey: next.clientKey,
              links: next.links.map(({ entityType, entityId }) => ({
                entityType,
                entityId,
              })),
            }),
          },
        );
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || 'Message not sent');
        }
        const data: { messageId: number } = await response.json();
        outboxStore.update(next.clientKey, {
          status: 'sent',
          sentId: data.messageId,
        });
      } catch (e) {
        outboxStore.update(next.clientKey, { status: 'failed' });
        toast.error(e instanceof Error ? e.message : 'Message not sent');
      } finally {
        busy.current = false;
        queryClient.invalidateQueries({
          queryKey: chatKeys.messages(next.conversationId),
        });
        queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
      }
    })();
  }, [items, queryClient]);

  return null;
}
