'use client';

import type { ComponentProps } from 'react';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

/** Underlined tab row used by client and business profiles. */
export function ProfileTabsList({
  className,
  ...props
}: ComponentProps<typeof TabsList>) {
  return (
    <TabsList
      className={cn(
        'mb-4 h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-0 border-b bg-transparent p-0',
        className,
      )}
      {...props}
    />
  );
}

export function ProfileTabsTrigger({
  className,
  ...props
}: ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      className={cn(
        '-mb-px h-10 flex-none shrink-0 cursor-pointer rounded-none border-b-2 border-transparent px-3 text-neutral-500 hover:text-neutral-900 data-[state=active]:border-brand data-[state=active]:bg-transparent data-[state=active]:text-neutral-900',
        className,
      )}
      {...props}
    />
  );
}
