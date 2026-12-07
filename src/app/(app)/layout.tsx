import Sidebar from '@/components/Sidebar';
import { AppHeader } from '@/components/AppHeader';
import { CommandPalette } from '@/components/CommandPalette';
import { WhatsNewWorkItems } from '@/components/WhatsNewWorkItems';
import { requireAuth } from '@/lib/auth-utils';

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
      <WhatsNewWorkItems />
    </>
  );
}
