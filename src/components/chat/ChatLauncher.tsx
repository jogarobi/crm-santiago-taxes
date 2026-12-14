'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Maximize2Icon, MessageCircleIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { useUnreadTotal } from '@/hooks/use-chat';
import { cn } from '@/lib/utils';
import { ConversationList } from './ConversationList';
import { ChatThread } from './ChatThread';
import { closeChatPanel, useChatPanel } from './chat-state';

/**
 * The floating chat, on every page except /chat. Desktop: a button in the
 * bottom-right that opens a fixed panel. Phones: a full-screen sheet. Each
 * device remembers whether it was open and which conversation.
 */
export function ChatLauncher() {
  const pathname = usePathname();
  const router = useRouter();
  const isMobile = useIsMobile();
  const panel = useChatPanel();
  const unread = useUnreadTotal();
  const onChatPage = pathname === '/chat' || pathname.startsWith('/chat/');

  // Escape closes the desktop panel.
  const isOpen = panel.open;
  useEffect(() => {
    if (!isOpen || isMobile || onChatPage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) {
        closeChatPanel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isMobile, onChatPage]);

  if (onChatPage) return null;

  const expand = () => {
    const id = panel.conversationId;
    panel.close();
    router.push(id ? `/chat/${id}` : '/chat');
  };

  const extra = (
    <>
      {!isMobile && (
        <Button
          variant='ghost'
          size='icon-sm'
          onClick={expand}
          aria-label='Open full chat page'
          title='Open full chat page'
        >
          <Maximize2Icon />
        </Button>
      )}
      <Button
        variant='ghost'
        size='icon-sm'
        onClick={panel.close}
        aria-label='Close chat'
        title='Close chat'
      >
        <XIcon />
      </Button>
    </>
  );

  const body =
    panel.conversationId != null ? (
      <ChatThread
        key={panel.conversationId}
        conversationId={panel.conversationId}
        onBack={() => panel.select(null)}
        onClose={() => panel.select(null)}
        onLinkClick={isMobile ? panel.close : undefined}
        headerExtra={extra}
        className='h-full'
      />
    ) : (
      <ConversationList
        selectedId={null}
        onSelect={(id) => panel.select(id)}
        headerExtra={extra}
        className='h-full'
      />
    );

  return (
    <>
      {!(panel.open && !isMobile) && (
        <Button
          onClick={() => panel.show()}
          className='fixed right-4 bottom-4 z-40 size-14 rounded-full shadow-lg [&_svg:not([class*=size-])]:size-6'
          aria-label={unread ? `Messages, ${unread} unread` : 'Messages'}
        >
          <MessageCircleIcon />
          {unread > 0 && (
            <span className='absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-white ring-2 ring-white'>
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      )}

      {isMobile ? (
        <Sheet open={panel.open} onOpenChange={(o) => (o ? panel.show() : panel.close())}>
          <SheetContent
            side='bottom'
            className='h-[100dvh] gap-0 p-0 [&>button.absolute]:hidden'
          >
            <SheetTitle className='sr-only'>Messages</SheetTitle>
            <SheetDescription className='sr-only'>
              Chat with your team.
            </SheetDescription>
            <div className='flex h-full flex-col pb-[env(safe-area-inset-bottom)]'>
              {body}
            </div>
          </SheetContent>
        </Sheet>
      ) : (
        panel.open && (
          <section
            aria-label='Messages'
            className={cn(
              'fixed right-4 bottom-4 z-40 flex h-[560px] max-h-[calc(100dvh-2rem)] w-[380px] flex-col overflow-hidden rounded-xl border bg-white shadow-2xl',
            )}
          >
            {body}
          </section>
        )
      )}
    </>
  );
}
