'use client';

import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useIsMobile } from '@/hooks/use-mobile';

/**
 * App-wide toasts. Top-right on desktop and top-center on phones, so they
 * never cover the chat button or a message box at the bottom of the screen.
 */
function Toaster(props: ToasterProps) {
  const isMobile = useIsMobile();
  return (
    <Sonner
      position={isMobile ? 'top-center' : 'top-right'}
      closeButton
      className='toaster group'
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };
