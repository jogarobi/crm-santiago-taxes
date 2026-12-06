'use client';

import Link from 'next/link';
import { ChevronRightIcon } from 'lucide-react';
import { useBreadcrumbs } from '@/hooks/use-breadcrumbs';

export function Breadcrumbs() {
  const { breadcrumbs } = useBreadcrumbs();

  return (
    <nav aria-label='Breadcrumb' className='flex min-w-0 items-center gap-1.5 overflow-hidden text-sm sm:gap-2'>
      {breadcrumbs.map((breadcrumb, index) => {
        const isLast = index === breadcrumbs.length - 1;

        return (
          <div key={breadcrumb.href} className='flex min-w-0 items-center gap-1.5 sm:gap-2'>
            {index > 0 && (
              <ChevronRightIcon className='size-4 shrink-0 text-muted-foreground' />
            )}
            {isLast ? (
              <span aria-current='page' title={breadcrumb.label} className='truncate font-medium text-foreground sm:text-[15px]'>
                {breadcrumb.label}
              </span>
            ) : (
              <Link
                href={breadcrumb.href}
                className='truncate text-muted-foreground transition-colors hover:text-foreground sm:text-[15px]'
              >
                {breadcrumb.label}
              </Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}
