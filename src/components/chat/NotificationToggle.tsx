'use client';

import { BellIcon, BellRingIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useChatNotifications } from './chat-state';

/**
 * Turns browser notifications for new messages on or off for this device.
 * Notifications show who wrote, never the message text.
 */
export function NotificationToggle() {
  const n = useChatNotifications();
  if (!n.supported) return null;

  const onClick = async () => {
    if (n.enabled) {
      n.disable();
      toast('Notifications off on this device');
      return;
    }
    if (n.permission === 'denied') {
      toast.error('Notifications are blocked', {
        description:
          'Allow notifications for this site in your browser settings, then try again.',
      });
      return;
    }
    const ok = await n.enable();
    if (ok) toast.success('Notifications on for this device');
  };

  const label = n.enabled ? 'Turn off notifications' : 'Turn on notifications';
  return (
    <Button
      variant='ghost'
      size='icon-sm'
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={n.enabled}
    >
      {n.enabled ? <BellRingIcon className='text-brand' /> : <BellIcon />}
    </Button>
  );
}
