'use client';

import { useState } from 'react';
import {
  Building2Icon,
  ClockIcon,
  Edit2Icon,
  Loader2,
  PlusIcon,
  TrashIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CreateBusinessDialog } from '@/components/CreateBusinessDialog';
import { DeleteBusinessDialog } from '@/components/DeleteBusinessDialog';
import { EditBusinessDialog } from '@/components/EditBusinessDialog';
import { useBusinesses } from '@/hooks/use-businesses';
import { fmtDate } from '@/lib/dates';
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

/** The client's businesses, with create, edit and delete. */
export function BusinessesTab({ accountId }: { accountId: number }) {
  const { data: businesses, isLoading: businessesLoading } =
    useBusinesses(accountId);
  const [createBusinessDialogOpen, setCreateBusinessDialogOpen] =
    useState(false);
  const [editBusinessDialogOpen, setEditBusinessDialogOpen] = useState(false);
  const [deleteBusinessDialogOpen, setDeleteBusinessDialogOpen] =
    useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(
    null,
  );

  return (
    <>
      <div className='bg-white border rounded-xl p-6 flex flex-col gap-5'>
        <div className='flex items-center justify-between'>
          <h3 className='text-lg font-semibold'>Businesses</h3>

          <Button
            className='bg-purple cursor-pointer'
            onClick={() => setCreateBusinessDialogOpen(true)}
          >
            <span>New</span>
            <PlusIcon />
          </Button>
        </div>

        {businessesLoading ? (
          <div className='flex items-center justify-center py-12'>
            <Loader2 className='w-5 h-5 animate-spin text-purple' />
            <span className='ml-2 text-neutral-600 text-sm'>
              Loading businesses...
            </span>
          </div>
        ) : businesses && businesses.length > 0 ? (
          <div className='flex flex-col gap-4'>
            {businesses.map((business) => (
              <div
                key={business.id}
                className='border w-full p-5 pr-6 rounded-lg flex flex-col gap-3.5 cursor-pointer hover:border-purple/50 transition-colors'
                onClick={() => {
                  window.location.href = `/clients/${accountId}/businesses/${business.id}`;
                }}
              >
                <div className='mb-1 flex items-center justify-between'>
                  {business.entity?.name && (
                    <span className='text-sm -ml-0.5 self-start font-medium bg-neutral-100 rounded-full px-2.5 py-0.5 capitalize'>
                      {business.entity.name}
                    </span>
                  )}

                  <div className='ml-auto flex items-center gap-5'>
                    <div
                      className='flex items-center gap-2 text-purple cursor-pointer'
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBusiness(business);
                        setEditBusinessDialogOpen(true);
                      }}
                    >
                      <Edit2Icon size={15} strokeWidth={2.4} />
                      <span className='text-[15px] font-medium'>Edit</span>
                    </div>

                    <div
                      className='text-red-700 flex items-center gap-2 cursor-pointer'
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBusiness(business);
                        setDeleteBusinessDialogOpen(true);
                      }}
                    >
                      <TrashIcon size={15} strokeWidth={2.4} />
                      <span className='text-[15px] font-medium'>Delete</span>
                    </div>
                  </div>
                </div>

                <h4 className='font-semibold text-start text-lg text-purple'>
                  {business.registeredName}
                </h4>
                {business.address && (
                  <p className='text-[15px] font-medium text-start'>
                    {business.address}
                  </p>
                )}
                <div className='flex items-center justify-between'>
                  {business.establishedDate && (
                    <div className='flex items-center gap-1.5 text-neutral-500'>
                      <Building2Icon size={19} strokeWidth={2.3} />
                      <p className='text-start text-[15px]'>
                        Incorporated {fmtDate(business.establishedDate)}
                      </p>
                    </div>
                  )}

                  {business.establishedDate && (
                    <div className='flex items-center gap-1.5'>
                      <ClockIcon size={16} strokeWidth={2.3} />
                      <span className='text-[15px]'>
                        {getTimeUntilAnniversary(business.establishedDate)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className='text-center py-12 text-neutral-500'>
            <p>No businesses found</p>
            <p className='text-sm mt-2'>
              Click &quot;New&quot; to add a business
            </p>
          </div>
        )}
      </div>
      <CreateBusinessDialog
        open={createBusinessDialogOpen}
        onOpenChange={setCreateBusinessDialogOpen}
        accountId={accountId}
        onSuccess={(businessId) => {
          window.location.href = `/clients/${accountId}/businesses/${businessId}`;
        }}
      />
      <EditBusinessDialog
        open={editBusinessDialogOpen}
        onOpenChange={setEditBusinessDialogOpen}
        accountId={accountId}
        business={selectedBusiness}
      />
      <DeleteBusinessDialog
        open={deleteBusinessDialogOpen}
        onOpenChange={setDeleteBusinessDialogOpen}
        accountId={accountId}
        business={selectedBusiness}
      />
    </>
  );
}
