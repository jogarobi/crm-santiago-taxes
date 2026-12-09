'use client';

import { useEffect } from 'react';

/** Open Radix layers that legitimately block clicks outside themselves. */
const OPEN_LAYER =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]';

/**
 * Safety net for a Radix bug: when one layer (menu, dialog) closes while
 * another opens, `pointer-events: none` can be left on <body> after both are
 * gone, freezing every click on the page. Whenever body's style changes,
 * check shortly after: if nothing that should block clicks is open, clear it.
 */
export function PointerEventsGuard() {
  useEffect(() => {
    const body = document.body;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      clearTimeout(timer);
      // Let open/close animations and focus handling settle first.
      timer = setTimeout(() => {
        if (
          body.style.pointerEvents === 'none' &&
          !document.querySelector(OPEN_LAYER)
        ) {
          body.style.pointerEvents = '';
        }
      }, 400);
    };
    const observer = new MutationObserver(check);
    observer.observe(body, { attributes: true, attributeFilter: ['style'] });
    // Also re-check whenever a layer is removed from the page.
    const childObserver = new MutationObserver(check);
    childObserver.observe(body, { childList: true });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      childObserver.disconnect();
    };
  }, []);
  return null;
}
