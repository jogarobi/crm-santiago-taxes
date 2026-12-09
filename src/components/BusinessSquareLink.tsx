'use client';

import { useState } from 'react';
import { CreditCardIcon } from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';
import { useUnlinkBusinessSquare } from '@/hooks/use-square-customers';

/**
 * Whether the business is linked to a Square customer, with Disconnect. Links
 * are made from the Payments page ("Link client" → business).
 */
export function BusinessSquareLink({
  businessId,
  squareId,
}: {
  businessId: number;
  squareId: string | null;
}) {
  const { can } = usePermissions();
  const unlink = useUnlinkBusinessSquare();
  const [confirming, setConfirming] = useState(false);

  if (!squareId) {
    return (
      <span
        className='flex items-center gap-1.5 text-neutral-400'
        title='Link it from an unlinked payment on the Payments page'
      >
        <CreditCardIcon size={14} /> Not linked to Square
      </span>
    );
  }

  return (
    <span className='flex items-center gap-1.5'>
      <CreditCardIcon size={14} className='text-neutral-400' /> Linked to Square
      {can('business', 'update') &&
        (confirming ? (
          <span className='text-xs text-neutral-600'>
            · Disconnect from Square?{' '}
            <button
              type='button'
              className='cursor-pointer text-purple hover:underline'
              disabled={unlink.isPending}
              onClick={() =>
                unlink.mutate(businessId, {
                  onSettled: () => setConfirming(false),
                })
              }
            >
              Yes
            </button>{' '}
            <button
              type='button'
              className='cursor-pointer text-purple hover:underline'
              onClick={() => setConfirming(false)}
            >
              No
            </button>
          </span>
        ) : (
          <button
            type='button'
            className='cursor-pointer text-xs text-neutral-500 hover:underline'
            onClick={() => setConfirming(true)}
          >
            Disconnect
          </button>
        ))}
    </span>
  );
}
