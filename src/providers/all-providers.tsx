import { SidebarProvider } from '@/components/ui/sidebar';
import { QueryProvider } from '@/providers/query-provider';
import { PointerEventsGuard } from '@/providers/pointer-events-guard';
import { VersionGuard } from '@/providers/version-guard';
import { Toaster } from '@/components/ui/sonner';

export default function AllProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <QueryProvider>
      <PointerEventsGuard />
      <VersionGuard />
      <SidebarProvider>{children}</SidebarProvider>
      <Toaster />
    </QueryProvider>
  );
}
