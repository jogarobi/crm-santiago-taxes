'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AddRelationshipDialog } from '@/components/AddRelationshipDialog';
import { DeleteRelationshipDialog } from '@/components/DeleteRelationshipDialog';
import { EditRelationshipDialog } from '@/components/EditRelationshipDialog';
import { RowMenu } from '@/components/client-profile/BusinessesCard';
import { useAccountRelationships } from '@/hooks/use-account-relationships';
import { toTitleCase } from '@/lib/utils/string';
import type { AccountRelationship } from '@/lib/types/account-relationship';

/** Family and other relationships to other clients, as a compact list. */
export function RelationshipsCard({ accountId }: { accountId: number }) {
  const { data: relationships } = useAccountRelationships(accountId);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AccountRelationship | null>(null);
  const [deleting, setDeleting] = useState<AccountRelationship | null>(null);

  return (
    <>
      <section className='flex min-w-0 flex-col gap-3 rounded-xl border bg-white p-5 sm:p-6'>
        <div className='flex items-center justify-between gap-2'>
          <h3 className='text-base font-semibold'>Relationships</h3>
          <Button
            variant='outline'
            size='sm'
            className='cursor-pointer'
            onClick={() => setAdding(true)}
          >
            <PlusIcon /> Add
          </Button>
        </div>

        {relationships && relationships.length > 0 ? (
          <ul className='-mx-2 flex flex-col'>
            {relationships.map((r) => {
              const other = r.relatedAccount;
              const name = other
                ? toTitleCase(`${other.firstName} ${other.lastName}`)
                : 'Unknown client';
              const initials = other
                ? `${other.firstName[0] ?? ''}${other.lastName[0] ?? ''}`
                : '?';
              const row = (
                <>
                  <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand'>
                    {initials}
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate text-sm font-medium text-neutral-900 group-hover:text-brand'>
                      {name}
                    </span>
                    <span className='block truncate text-xs text-neutral-500 capitalize'>
                      {r.relationship}
                    </span>
                  </span>
                </>
              );
              const rowClass =
                'flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none';
              return (
                <li
                  key={r.id}
                  className='group flex items-center gap-1 rounded-lg hover:bg-neutral-50'
                >
                  {other?.id ? (
                    <Link href={`/clients/${other.id}`} className={rowClass}>
                      {row}
                    </Link>
                  ) : (
                    <span className={rowClass}>{row}</span>
                  )}
                  <RowMenu
                    label={name}
                    onEdit={() => setEditing(r)}
                    onDelete={() => setDeleting(r)}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className='text-sm text-neutral-500'>No relationships yet.</p>
        )}
      </section>
      <AddRelationshipDialog
        open={adding}
        onOpenChange={setAdding}
        accountId={accountId}
      />
      <EditRelationshipDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        accountId={accountId}
        relationship={editing}
      />
      <DeleteRelationshipDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        accountId={accountId}
        relationship={deleting}
      />
    </>
  );
}
