'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { MessageCircleIcon } from 'lucide-react';
import { ConversationList } from '@/components/chat/ConversationList';
import { ChatThread } from '@/components/chat/ChatThread';
import { cn } from '@/lib/utils';

/**
 * /chat and /chat/[id]. Desktop: conversation list and thread side by side.
 * Phones: the list, or the thread with a back button.
 */
export default function ChatPage() {
  const router = useRouter();
  const params = useParams<{ id?: string[] }>();
  const raw = params.id?.[0];
  const parsed = raw ? Number(raw) : NaN;
  const selectedId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;

  useEffect(() => {
    document.title = 'Messages | Santiago Taxes CRM';
  }, []);

  const select = (id: number | null) =>
    router.push(id ? `/chat/${id}` : '/chat');

  return (
    <div className='flex h-[calc(100dvh-9.5rem)] min-h-[420px] overflow-hidden rounded-xl border bg-white lg:h-[calc(100dvh-10.5rem)]'>
      <ConversationList
        selectedId={selectedId}
        onSelect={select}
        className={cn(
          'w-full border-r md:w-80 md:shrink-0',
          selectedId != null && 'hidden md:flex',
        )}
      />
      {selectedId != null ? (
        <ChatThread
          key={selectedId}
          conversationId={selectedId}
          onBack={() => select(null)}
          onClose={() => select(null)}
          backOnlyOnMobile
          className='min-w-0 flex-1'
        />
      ) : (
        <div className='hidden flex-1 flex-col items-center justify-center gap-2 text-center text-muted-foreground md:flex'>
          <MessageCircleIcon className='size-8' />
          <p className='text-sm'>Pick a conversation, or start a new one.</p>
        </div>
      )}
    </div>
  );
}
