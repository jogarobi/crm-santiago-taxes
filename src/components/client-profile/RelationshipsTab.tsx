'use client';

import { useState } from 'react';
import { Edit2Icon, PlusIcon, TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AddRelationshipDialog } from '@/components/AddRelationshipDialog';
import { DeleteRelationshipDialog } from '@/components/DeleteRelationshipDialog';
import { EditRelationshipDialog } from '@/components/EditRelationshipDialog';
import { useAccountRelationships } from '@/hooks/use-account-relationships';
import type { AccountRelationship } from '@/lib/types/account-relationship';

/** Family and other relationships to other clients. */
export function RelationshipsTab({ accountId }: { accountId: number }) {
  const { data: relationships } = useAccountRelationships(accountId);
  const [addRelationshipDialogOpen, setAddRelationshipDialogOpen] =
    useState(false);
  const [editRelationshipDialogOpen, setEditRelationshipDialogOpen] =
    useState(false);
  const [deleteRelationshipDialogOpen, setDeleteRelationshipDialogOpen] =
    useState(false);
  const [selectedRelationship, setSelectedRelationship] =
    useState<AccountRelationship | null>(null);

  return (
    <>
      <div className='bg-white border rounded-xl p-6'>
        <div className='flex items-center justify-between mb-6'>
          <h3 className='text-lg font-semibold'>Relationships</h3>
          <Button
            className='bg-purple cursor-pointer'
            onClick={() => setAddRelationshipDialogOpen(true)}
          >
            <span>Add Relationship</span>
            <PlusIcon />
          </Button>
        </div>

        {relationships && relationships.length > 0 ? (
          <div className='space-y-4'>
            {relationships.map((relationship) => (
              <div
                key={relationship.id}
                className='border rounded-lg p-4 flex items-center justify-between'
              >
                <button
                  className='flex items-center gap-3 text-left hover:opacity-80 transition-opacity cursor-pointer'
                  onClick={() => {
                    if (relationship.relatedAccount?.id) {
                      window.location.href = `/clients/${relationship.relatedAccount.id}`;
                    }
                  }}
                >
                  <div className='text-lg font-medium h-10 w-10 rounded-full bg-purple text-white flex items-center justify-center shrink-0'>
                    {relationship.relatedAccount?.firstName[0]}
                    {relationship.relatedAccount?.lastName[0]}
                  </div>
                  <div>
                    <p className='font-semibold'>
                      {relationship.relatedAccount?.firstName}{' '}
                      {relationship.relatedAccount?.lastName}
                    </p>
                    <p className='text-sm text-neutral-500 capitalize'>
                      {relationship.relationship}
                    </p>
                  </div>
                </button>
                <div className='flex items-center gap-2'>
                  <Button
                    variant='outline'
                    size='sm'
                    className='cursor-pointer'
                    onClick={() => {
                      setSelectedRelationship(relationship);
                      setEditRelationshipDialogOpen(true);
                    }}
                  >
                    <Edit2Icon size={14} />
                  </Button>
                  <Button
                    variant='outline'
                    size='sm'
                    className='text-red-600 hover:text-red-700 cursor-pointer'
                    onClick={() => {
                      setSelectedRelationship(relationship);
                      setDeleteRelationshipDialogOpen(true);
                    }}
                  >
                    <TrashIcon size={14} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className='text-center py-8 text-neutral-500'>
            <p className='mb-2'>No relationships found</p>
          </div>
        )}
      </div>
      <AddRelationshipDialog
        open={addRelationshipDialogOpen}
        onOpenChange={setAddRelationshipDialogOpen}
        accountId={accountId}
      />
      <EditRelationshipDialog
        open={editRelationshipDialogOpen}
        onOpenChange={setEditRelationshipDialogOpen}
        accountId={accountId}
        relationship={selectedRelationship}
      />
      <DeleteRelationshipDialog
        open={deleteRelationshipDialogOpen}
        onOpenChange={setDeleteRelationshipDialogOpen}
        accountId={accountId}
        relationship={selectedRelationship}
      />
    </>
  );
}
