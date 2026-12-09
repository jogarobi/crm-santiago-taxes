'use client';

import { useSyncExternalStore } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

type Session = { user: SessionUser } | null;

function toSession(user: User | null | undefined): Session {
  if (!user) return null;
  const metadata = user.user_metadata ?? {};
  return {
    user: {
      id: user.id,
      email: user.email ?? '',
      name:
        (metadata.name as string | undefined) ??
        (metadata.full_name as string | undefined) ??
        user.email ??
        '',
    },
  };
}

/*
 * One shared store for the whole app instead of a Supabase call per
 * component. Every dialog that used this hook used to call getUser() on
 * mount and again on every auth event, from inside onAuthStateChange. Calling
 * auth methods inside that callback can deadlock the Supabase client (it
 * holds its auth lock while the callback runs), which stops token refresh
 * and leaves the app half signed-out. Here the user comes from the event's
 * own session, and the one getUser() runs outside the callback.
 */
let current: Session = null;
let started = false;
const listeners = new Set<() => void>();

function set(next: Session) {
  const same =
    current?.user.id === next?.user.id &&
    current?.user.email === next?.user.email &&
    current?.user.name === next?.user.name;
  if (same) return;
  current = next;
  listeners.forEach((l) => l());
}

function start() {
  if (started) return;
  started = true;
  const supabase = createClient();
  supabase.auth.getUser().then(({ data }) => set(toSession(data.user)));
  // No awaits or Supabase calls in here: just read the event's session.
  supabase.auth.onAuthStateChange((_event, session) => {
    set(toSession(session?.user));
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The signed-in user as `{ user }`, or null before it loads or when signed
 * out. Shared by every component; safe to use in many places at once.
 */
export function useSessionUser(): Session {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
