'use client';

import { useSyncExternalStore } from 'react';
import type { ChatLinkInput } from '@/lib/types/chat';

/*
 * Small client-side stores for chat UI state, shared by the floating panel,
 * the /chat page and the realtime listener. Browser storage is wrapped in
 * try/catch: it can be unavailable (private windows, blocked storage).
 */

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not saved; the UI still works for this page view.
  }
}

function createStore<T>(key: string | null, initial: T) {
  let value = initial;
  let loaded = key == null;
  const listeners = new Set<() => void>();
  return {
    get(): T {
      if (!loaded && typeof window !== 'undefined') {
        loaded = true;
        value = read(key!, initial);
      }
      return value;
    },
    set(next: T) {
      value = next;
      loaded = true;
      if (key) write(key, next);
      listeners.forEach((l) => l());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    initial,
  };
}

// Floating panel ------------------------------------------------------------

type PanelState = { open: boolean; conversationId: number | null };

const panel = createStore<PanelState>('chat:panel', {
  open: false,
  conversationId: null,
});

/** The floating chat panel (sheet on phones). Remembered per device. */
export function useChatPanel() {
  const state = useSyncExternalStore(panel.subscribe, panel.get, () => panel.initial);
  return {
    ...state,
    /** Opens the panel, optionally on one conversation. */
    show: (conversationId?: number | null) =>
      panel.set({
        open: true,
        conversationId:
          conversationId === undefined ? panel.get().conversationId : conversationId,
      }),
    close: () => panel.set({ ...panel.get(), open: false }),
    select: (conversationId: number | null) =>
      panel.set({ ...panel.get(), conversationId }),
  };
}

/** Opens the floating chat on a conversation, from anywhere (e.g. a toast). */
export function openChatPanel(conversationId?: number | null) {
  panel.set({
    open: true,
    conversationId:
      conversationId === undefined ? panel.get().conversationId : conversationId,
  });
}

/** Closes the floating chat (keeps the last conversation). */
export function closeChatPanel() {
  panel.set({ ...panel.get(), open: false });
}

// Opening a conversation from anywhere --------------------------------------

let chatNavigator: ((conversationId: number) => void) | null = null;

/** Registered by ChatRealtime: navigates within the /chat page. */
export function setChatNavigator(fn: ((conversationId: number) => void) | null) {
  chatNavigator = fn;
}

/**
 * Opens a conversation: on the /chat page it switches the page's thread;
 * anywhere else it opens the floating panel.
 */
export function openConversation(conversationId: number) {
  const onChatPage =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/chat' ||
      window.location.pathname.startsWith('/chat/'));
  if (onChatPage && chatNavigator) chatNavigator(conversationId);
  else openChatPanel(conversationId);
}

// Outgoing messages ----------------------------------------------------------

/**
 * Messages being sent. Kept here (not in the thread) so a send keeps going,
 * and a failed one keeps its Retry, when the thread closes or you switch
 * conversations. In memory only: message text is never stored in the
 * browser.
 */
export type OutgoingMessage = {
  clientKey: string;
  conversationId: number;
  body: string;
  /** Linked records, with labels for showing them before the send lands. */
  links: (ChatLinkInput & { label: string })[];
  status: 'queued' | 'sending' | 'failed' | 'sent';
  /** Set once the server stored it; shown until the thread's refetch has it. */
  sentId?: number;
};

const outbox = createStore<OutgoingMessage[]>(null, []);

/** A random v4 UUID, also where crypto.randomUUID isn't available. */
export function newClientKey() {
  const c: Crypto = globalThis.crypto;
  // randomUUID only exists in secure contexts (https, localhost).
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const outboxStore = {
  get: outbox.get,
  subscribe: outbox.subscribe,
  enqueue(
    conversationId: number,
    body: string,
    links: (ChatLinkInput & { label: string })[] = [],
  ) {
    outbox.set([
      ...outbox.get(),
      { clientKey: newClientKey(), conversationId, body, links, status: 'queued' },
    ]);
  },
  update(clientKey: string, patch: Partial<OutgoingMessage>) {
    outbox.set(
      outbox.get().map((m) => (m.clientKey === clientKey ? { ...m, ...patch } : m)),
    );
  },
  retry(clientKey: string) {
    outboxStore.update(clientKey, { status: 'queued' });
  },
  /** Drops sent messages the thread has loaded. */
  removeSent(ids: Set<number>) {
    const list = outbox.get();
    if (list.some((m) => m.sentId != null && ids.has(m.sentId))) {
      outbox.set(list.filter((m) => m.sentId == null || !ids.has(m.sentId)));
    }
  },
};

const EMPTY: OutgoingMessage[] = [];

/** Outgoing messages for one conversation. */
export function useOutbox(conversationId: number) {
  const all = useSyncExternalStore(outbox.subscribe, outbox.get, () => EMPTY);
  return all.filter((m) => m.conversationId === conversationId);
}

// Conversations on screen -----------------------------------------------------

const viewing = new Map<number, number>();

/**
 * Registers a thread as on screen. New messages there don't toast or notify.
 * Returns the cleanup function.
 */
export function markViewing(conversationId: number) {
  viewing.set(conversationId, (viewing.get(conversationId) ?? 0) + 1);
  return () => {
    const n = (viewing.get(conversationId) ?? 1) - 1;
    if (n <= 0) viewing.delete(conversationId);
    else viewing.set(conversationId, n);
  };
}

/** True when the thread is open, scrolled to the newest message, and the tab is visible. */
export function isViewing(conversationId: number) {
  return (
    viewing.has(conversationId) &&
    typeof document !== 'undefined' &&
    document.visibilityState === 'visible'
  );
}

// Browser notifications --------------------------------------------------------

const notify = createStore<boolean>('chat:notify', false);

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

const noSubscribe = () => () => {};

/** Whether this device shows browser notifications for new messages. */
export function useChatNotifications() {
  const enabled = useSyncExternalStore(notify.subscribe, notify.get, () => false);
  // Read browser capabilities only after hydration (the server says "no").
  const supported = useSyncExternalStore(
    noSubscribe,
    notificationsSupported,
    () => false,
  );
  const permission = useSyncExternalStore(
    notify.subscribe,
    () => (notificationsSupported() ? Notification.permission : 'denied'),
    () => 'default' as NotificationPermission,
  );
  return {
    supported,
    enabled: enabled && permission === 'granted',
    permission,
    async enable() {
      if (!notificationsSupported()) return false;
      const result =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
      notify.set(result === 'granted');
      return result === 'granted';
    },
    disable() {
      notify.set(false);
    },
  };
}

export function browserNotificationsOn() {
  return (
    notificationsSupported() &&
    notify.get() &&
    Notification.permission === 'granted'
  );
}

// Sharing a record ----------------------------------------------------------------

export type ShareTarget = ChatLinkInput & {
  /** Shown in the share dialog, e.g. "Note · Maria Lopez". */
  label: string;
};

const share = createStore<ShareTarget | null>(null, null);

/** Opens the "Share in chat" dialog for a record. */
export function shareInChat(target: ShareTarget) {
  share.set(target);
}

const closeShare = () => share.set(null);

export function useShareTarget() {
  const target = useSyncExternalStore(share.subscribe, share.get, () => null);
  return { target, close: closeShare };
}

// Opening a linked record --------------------------------------------------------

const viewer = createStore<ChatLinkInput | null>(null, null);

/** Opens a work item, note or touchpoint linked from chat in its own dialog. */
export function viewRecord(link: ChatLinkInput) {
  viewer.set(link);
}

const closeViewer = () => viewer.set(null);

export function useViewedRecord() {
  const link = useSyncExternalStore(viewer.subscribe, viewer.get, () => null);
  return { link, close: closeViewer };
}
