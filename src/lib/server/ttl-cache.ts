import 'server-only';

/**
 * Small in-memory cache for slow external calls (Square). Per server
 * instance only: it smooths repeated loads, it is not shared storage.
 */
export function ttlCache<T>(ttlMs: number, maxEntries = 50) {
  const entries = new Map<string, { at: number; value: Promise<T> }>();
  return async (key: string, load: () => Promise<T>): Promise<T> => {
    const hit = entries.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.value;
    const value = load();
    entries.set(key, { at: Date.now(), value });
    // Failed loads are not kept.
    value.catch(() => entries.delete(key));
    if (entries.size > maxEntries)
      entries.delete(entries.keys().next().value as string);
    return value;
  };
}
