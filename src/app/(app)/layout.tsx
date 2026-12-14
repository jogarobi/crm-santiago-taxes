import Sidebar from '@/components/Sidebar';
import { AppHeader } from '@/components/AppHeader';
import { CommandPalette } from '@/components/CommandPalette';
import { WhatsNewTour } from '@/components/WhatsNew';
import { requireAuth } from '@/lib/auth-utils';
import { ChatRealtime } from '@/components/chat/ChatRealtime';
import { ChatLauncher } from '@/components/chat/ChatLauncher';
import { ChatOutbox } from '@/components/chat/ChatOutbox';
import { ChatRecordViewer } from '@/components/chat/ChatRecordViewer';
import { ShareInChatHost } from '@/components/chat/ShareInChat';

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAuth();
  return (
    <>
      <Sidebar />

      <main className='w-full min-w-0'>
        <AppHeader />
        <section className='px-4 pt-2 pb-8 sm:px-6 lg:px-10 lg:pb-10'>{children}</section>
      </main>

      <CommandPalette />
      <WhatsNewTour />
      <ChatRealtime />
      <ChatOutbox />
      <ShareInChatHost />
      <ChatRecordViewer />
      <ChatLauncher />
    </>
  );
}
