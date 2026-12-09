import { SidebarProvider } from '@/components/ui/sidebar';
import { QueryProvider } from '@/providers/query-provider';
import { PointerEventsGuard } from '@/providers/pointer-events-guard';

export default function AllProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <QueryProvider>
      <PointerEventsGuard />
      <SidebarProvider>{children}</SidebarProvider>
    </QueryProvider>
  );
}
