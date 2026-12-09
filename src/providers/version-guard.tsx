'use client';

import { useEffect, useState } from 'react';
import { RefreshCwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

const LOADED = process.env.NEXT_PUBLIC_DEPLOYMENT_ID ?? 'dev';
const CHECK_EVERY_MS = 2 * 60 * 1000;

/**
 * A tab left open across a deploy keeps running the old build. Navigating
 * then silently fails: the server answers with the new build's page, which
 * the old one can't load. This checks /api/version every couple of minutes
 * and when the tab comes back into view. Once a new version is live, link
 * clicks do a full page load (which always works) and a small notice offers
 * a reload.
 */
export function VersionGuard() {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (LOADED === 'dev') return;
    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetch('/api/version', { cache: 'no-store' });
        if (!res.ok) return;
        const { deploymentId } = (await res.json()) as {
          deploymentId?: string;
        };
        if (!cancelled && deploymentId && deploymentId !== LOADED) {
          setStale(true);
        }
      } catch {
        // Offline or similar: try again later.
      }
    };
    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // A chunk from an older build failing to load is the same problem caught
  // in the act: reload once (not in a loop) to get the current version.
  useEffect(() => {
    const isChunkError = (reason: unknown) => {
      const text =
        reason instanceof Error
          ? `${reason.name} ${reason.message}`
          : String(reason ?? '');
      return /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Failed to load chunk/i.test(
        text,
      );
    };
    const reloadOnce = () => {
      const key = 'versionGuard.reloadedAt';
      const last = Number(sessionStorage.getItem(key) ?? 0);
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    };
    const onError = (e: ErrorEvent) => {
      if (isChunkError(e.error ?? e.message)) reloadOnce();
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      if (isChunkError(e.reason)) reloadOnce();
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    if (!stale) return;
    // Capture phase, before Next's <Link> handler: same-site links become a
    // full page load so the new version is fetched.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!(a instanceof HTMLAnchorElement)) return;
      if (a.target && a.target !== '_self') return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      window.location.assign(url.href);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [stale]);

  if (!stale) return null;
  return (
    <div
      role='status'
      className='fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border bg-white py-2 pr-2 pl-4 text-sm shadow-lg'
    >
      A new version of the CRM is available.
      <Button
        size='sm'
        className='cursor-pointer'
        onClick={() => window.location.reload()}
      >
        <RefreshCwIcon /> Reload
      </Button>
    </div>
  );
}
