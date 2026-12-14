'use client';

import { useSyncExternalStore } from 'react';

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

/** True when the thread is open and the tab is visible. */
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

/** Whether this device shows browser notifications for new messages. */
export function useChatNotifications() {
  const enabled = useSyncExternalStore(notify.subscribe, notify.get, () => false);
  const permission =
    notificationsSupported() ? Notification.permission : 'denied';
  return {
    supported: notificationsSupported(),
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
