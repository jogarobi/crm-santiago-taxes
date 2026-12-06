import * as React from 'react';
import Link from 'next/link';

import { cn } from '@/lib/utils';

/**
 * Phone layout for a wide table: one stacked row per record. Render it next
 * to the table and wrap the table in `hidden md:block`; this list hides
 * itself from md up.
 */
function MobileList({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot='mobile-list'
      className={cn('divide-y md:hidden', className)}
      {...props}
    />
  );
}

const tappable =
  '-mx-4 -my-3 block rounded-md px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-neutral-50';

/**
 * One record. `title` and `aside` share the first line (aside is for an
 * amount or badge); `meta` items are joined with a dot below; `actions`
 * sits on its own row. With `href` the title area becomes a link; with
 * `onClick`, a button (for rows that open a detail panel).
 */
function MobileListItem({
  title,
  aside,
  meta,
  actions,
  href,
  onClick,
  className,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  meta?: React.ReactNode[];
  actions?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const items = (meta ?? []).filter(
    (m) => m !== null && m !== undefined && m !== false && m !== '',
  );
  const body = (
    <>
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0 font-medium text-neutral-900'>{title}</div>
        {aside && <div className='shrink-0'>{aside}</div>}
      </div>
      {items.length > 0 && (
        <div className='mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-neutral-500'>
          {items.map((m, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span aria-hidden='true'>·</span>}
              <span>{m}</span>
            </React.Fragment>
          ))}
        </div>
      )}
    </>
  );
  return (
    <li data-slot='mobile-list-item' className={cn('px-4 py-3', className)}>
      {href ? (
        <Link href={href} className={tappable}>
          {body}
        </Link>
      ) : onClick ? (
        <button
          type='button'
          onClick={onClick}
          className={cn(
            tappable,
            'w-[calc(100%+2rem)] cursor-pointer text-left',
          )}
        >
          {body}
        </button>
      ) : (
        body
      )}
      {actions && <div className='mt-3 flex flex-wrap gap-2'>{actions}</div>}
    </li>
  );
}

export { MobileList, MobileListItem };
