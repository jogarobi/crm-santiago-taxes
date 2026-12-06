import Link from 'next/link';
import { ShieldX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

export default function ForbiddenPage() {
  return (
    <Empty className='min-h-[60vh]'>
      <EmptyHeader>
        <EmptyMedia variant='icon'>
          <ShieldX />
        </EmptyMedia>
        <EmptyTitle>Access denied</EmptyTitle>
        <EmptyDescription>
          You don&apos;t have permission to view this page. Ask an owner or
          admin if you need access.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href='/'>Back to dashboard</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
