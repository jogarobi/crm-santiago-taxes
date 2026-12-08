'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2Icon,
  Edit2Icon,
  Loader2,
  MoreHorizontalIcon,
  PlusIcon,
  TrashIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CreateBusinessDialog } from '@/components/CreateBusinessDialog';
import { DeleteBusinessDialog } from '@/components/DeleteBusinessDialog';
import { EditBusinessDialog } from '@/components/EditBusinessDialog';
import { useBusinesses } from '@/hooks/use-businesses';
import { toTitleCase } from '@/lib/utils/string';
import type { Business } from '@/lib/types/business';

function getTimeUntilAnniversary(establishedDate: string): string {
  const established = new Date(establishedDate);
  const today = new Date();

  // Get this year's anniversary
  let nextAnniversary = new Date(
    today.getFullYear(),
    established.getMonth(),
    established.getDate(),
  );

  // If this year's anniversary has passed, use next year's
  if (nextAnniversary < today) {
    nextAnniversary = new Date(
      today.getFullYear() + 1,
      established.getMonth(),
      established.getDate(),
    );
  }

  // Calculate months difference
  const monthsDiff =
    (nextAnniversary.getFullYear() - today.getFullYear()) * 12 +
    (nextAnniversary.getMonth() - today.getMonth());

  // Calculate days remaining after full months
  const daysDiff =
    Math.floor(
      (nextAnniversary.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    ) -
    monthsDiff * 30;

  if (monthsDiff === 0) {
    if (daysDiff <= 0) {
      return 'Today';
    } else if (daysDiff === 1) {
      return 'Due in 1 day';
    } else {
      return `Due in ${daysDiff} days`;
    }
  } else if (monthsDiff === 1) {
    return 'Due in 1 month';
  } else {
    return `Due in ${monthsDiff} months`;
  }
}

/** The client's businesses as a compact list, with create, edit and delete. */
export function BusinessesCard({ accountId }: { accountId: number }) {
  const router = useRouter();
  const { data: businesses, isLoading } = useBusinesses(accountId);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Business | null>(null);
  const [deleting, setDeleting] = useState<Business | null>(null);

  return (
    <>
      <section className='flex min-w-0 flex-col gap-3 rounded-xl border bg-white p-5 sm:p-6'>
        <div className='flex items-center justify-between gap-2'>
          <h3 className='text-base font-semibold'>Businesses</h3>
          <Button
            variant='outline'
            size='sm'
            className='cursor-pointer'
            onClick={() => setCreating(true)}
          >
            <PlusIcon /> Add
          </Button>
        </div>

        {isLoading ? (
          <Loader2 className='size-4 animate-spin text-purple' />
        ) : businesses && businesses.length > 0 ? (
          <ul className='-mx-2 flex flex-col'>
            {businesses.map((b) => (
              <li
                key={b.id}
                className='group flex items-center gap-1 rounded-lg hover:bg-neutral-50'
              >
                <Link
                  href={`/clients/${accountId}/businesses/${b.id}`}
                  className='flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
                >
                  <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand'>
                    <Building2Icon className='size-4' aria-hidden />
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate text-sm font-medium text-neutral-900 group-hover:text-brand'>
                      {toTitleCase(b.registeredName)}
                    </span>
                    <span className='block truncate text-xs text-neutral-500'>
                      {[
                        b.entity?.name,
                        b.establishedDate &&
                          `Anniversary ${getTimeUntilAnniversary(b.establishedDate).toLowerCase()}`,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Business'}
                    </span>
                  </span>
                </Link>
                <RowMenu
                  label={b.registeredName}
                  onEdit={() => setEditing(b)}
                  onDelete={() => setDeleting(b)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className='text-sm text-neutral-500'>No businesses yet.</p>
        )}
      </section>
      <CreateBusinessDialog
        open={creating}
        onOpenChange={setCreating}
        accountId={accountId}
        onSuccess={(businessId) =>
          router.push(`/clients/${accountId}/businesses/${businessId}`)
        }
      />
      <EditBusinessDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        accountId={accountId}
        business={editing}
      />
      <DeleteBusinessDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        accountId={accountId}
        business={deleting}
      />
    </>
  );
}

/** Edit / delete menu at the end of a compact list row. */
export function RowMenu({
  label,
  onEdit,
  onDelete,
}: {
  label: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='size-8 shrink-0 cursor-pointer text-neutral-400 hover:text-neutral-700'
          aria-label={`Actions for ${label}`}
        >
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem className='cursor-pointer' onClick={onEdit}>
          <Edit2Icon /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          className='cursor-pointer text-red-700 focus:text-red-700'
          onClick={onDelete}
        >
          <TrashIcon className='text-red-700' /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
