import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ChatConversation,
  ChatLinkInput,
  ChatMessage,
  ChatMessagesPage,
} from '@/lib/types/chat';

export const chatKeys = {
  all: ['chat'] as const,
  inbox: () => [...chatKeys.all, 'inbox'] as const,
  conversation: (id: number) => [...chatKeys.all, 'conversation', id] as const,
  messages: (id: number) => [...chatKeys.all, 'messages', id] as const,
};

/** Throws the API's error message, so callers can show it. */
async function json<T>(response: Response, fallback: string): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || fallback);
  }
  return response.json();
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

export async function fetchInbox(): Promise<ChatConversation[]> {
  const data = await json<{ conversations: ChatConversation[] }>(
    await fetch('/api/chat/conversations'),
    'Failed to load conversations',
  );
  return data.conversations;
}

/** My conversations, newest activity first. Kept fresh by ChatRealtime. */
export function useInbox(options?: { refetchInterval?: number | false }) {
  return useQuery({
    queryKey: chatKeys.inbox(),
    queryFn: fetchInbox,
    staleTime: 30_000,
    refetchInterval: options?.refetchInterval,
  });
}

/** Unread messages across conversations that aren't muted. */
export function useUnreadTotal() {
  const { data } = useInbox();
  return (data ?? []).reduce(
    (sum, c) => (c.muted ? sum : sum + c.unreadCount),
    0,
  );
}

/** One conversation, read from the inbox (same shape, no extra request). */
export function useConversation(id: number | null) {
  const inbox = useInbox();
  return {
    ...inbox,
    data: id == null ? undefined : inbox.data?.find((c) => c.id === id),
  };
}

export function useMessages(conversationId: number | null) {
  return useInfiniteQuery({
    queryKey: chatKeys.messages(conversationId ?? 0),
    enabled: conversationId != null,
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ limit: '50' });
      if (pageParam) params.set('before', String(pageParam));
      return json<ChatMessagesPage>(
        await fetch(
          `/api/chat/conversations/${conversationId}/messages?${params}`,
        ),
        'Failed to load messages',
      );
    },
    // Pages go newest to oldest; the next page is before the oldest loaded.
    getNextPageParam: (last) =>
      last.hasMore && last.messages.length > 0 ? last.messages[0].id : null,
  });
}

export interface SendMessageInput {
  conversationId: number;
  body: string;
  links?: ChatLinkInput[];
  /** Reused on retry so the server never stores the message twice. */
  clientKey: string;
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ conversationId, ...input }: SendMessageInput) =>
      json<{ message: ChatMessage | null; messageId: number }>(
        await fetch(
          `/api/chat/conversations/${conversationId}/messages`,
          send('POST', input),
        ),
        'Failed to send message',
      ),
    onSettled: (_data, _error, { conversationId }) => {
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(conversationId),
      });
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
    },
  });
}

export function useEditMessage(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: number; body: string }) =>
      json<{ message: ChatMessage }>(
        await fetch(`/api/chat/messages/${id}`, send('PATCH', { body })),
        'Failed to edit message',
      ),
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(conversationId),
      });
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
    },
  });
}

export function useDeleteMessage(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      json<{ success: boolean }>(
        await fetch(`/api/chat/messages/${id}`, send('DELETE')),
        'Failed to delete message',
      ),
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(conversationId),
      });
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
    },
  });
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      conversationId,
      messageId,
    }: {
      conversationId: number;
      messageId: number;
    }) =>
      json<{ success: boolean }>(
        await fetch(
          `/api/chat/conversations/${conversationId}/read`,
          send('PUT', { messageId }),
        ),
        'Failed to mark as read',
      ),
    // Clear the badge right away; the inbox refetch confirms it.
    onMutate: ({ conversationId, messageId }) => {
      queryClient.setQueryData<ChatConversation[]>(chatKeys.inbox(), (old) =>
        old?.map((c) =>
          c.id === conversationId
            ? { ...c, unreadCount: 0, lastReadMessageId: messageId }
            : c,
        ),
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() }),
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { memberStaffIds: number[]; title?: string }) =>
      json<{ conversation: ChatConversation }>(
        await fetch('/api/chat/conversations', send('POST', input)),
        'Failed to start the conversation',
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() }),
  });
}

export function useUpdateConversation(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title?: string; muted?: boolean }) =>
      json<{ conversation: ChatConversation }>(
        await fetch(
          `/api/chat/conversations/${conversationId}`,
          send('PATCH', input),
        ),
        'Failed to update the conversation',
      ),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(conversationId),
      });
    },
  });
}

export function useAddMembers(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (staffIds: number[]) =>
      json<{ conversation: ChatConversation }>(
        await fetch(
          `/api/chat/conversations/${conversationId}/members`,
          send('POST', { staffIds }),
        ),
        'Failed to add people',
      ),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(conversationId),
      });
    },
  });
}

export function useRemoveMember(conversationId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (staffId: number) =>
      json<{ success: boolean }>(
        await fetch(
          `/api/chat/conversations/${conversationId}/members/${staffId}`,
          send('DELETE'),
        ),
        'Failed to remove from the group',
      ),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: chatKeys.inbox() });
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(conversationId),
      });
    },
  });
}
