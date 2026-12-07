'use client';

import { useState } from 'react';
import { LinkIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CreateClientDialog } from '@/components/CreateClientDialog';
import { LinkClientDialog } from '@/components/LinkClientDialog';
import { CreateBusinessDialog } from '@/components/CreateBusinessDialog';
import { LinkBusinessDialog } from '@/components/payments/LinkBusinessDialog';
import {
  useLinkBusinessSquare,
  useLinkSquareCustomer,
} from '@/hooks/use-square-customers';
import { usePermissions } from '@/hooks/use-permissions';

/**
 * For a Square customer that isn't a CRM client yet: link them to an
 * existing client or create a new client from the Square customer.
 */
export function LinkCustomerMenu({
  squareCustomerId,
  name,
}: {
  squareCustomerId: string;
  /** Square company name when there is one, else the person's name. */
  name: string;
}) {
  const { can } = usePermissions();
  const link = useLinkSquareCustomer();
  const [linkOpen, setLinkOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const linkBusiness = useLinkBusinessSquare();
  const [businessOpen, setBusinessOpen] = useState(false);
  // Creating a business: first pick the client who owns it.
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerId, setOwnerId] = useState<number | null>(null);
  if (!can('client', 'update')) return null;

  const linkToBusiness = (businessId: number) =>
    linkBusiness.mutate(
      { businessId, squareCustomerId },
      {
        onSuccess: () => setBusinessOpen(false),
        onError: (error) => window.alert(error.message),
      },
    );

  return (
    <span onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type='button'
            className='ml-2 inline-flex cursor-pointer items-center gap-1 text-xs text-purple hover:underline'
          >
            <LinkIcon className='size-3' /> Link client
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='start'>
          <DropdownMenuItem onClick={() => setLinkOpen(true)}>
            Link to existing client
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setCreateOpen(true)}>
            Create new client
          </DropdownMenuItem>
          {can('business', 'update') && (
            <>
              <DropdownMenuItem onClick={() => setBusinessOpen(true)}>
                Link to existing business
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setOwnerOpen(true)}>
                Create new business
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <LinkClientDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        customerName={name}
        isLinking={link.isPending}
        onSelect={(accountId) =>
          link.mutate(
            { accountId, squareCustomerId },
            {
              onSuccess: () => setLinkOpen(false),
              onError: (error) => window.alert(error.message),
            },
          )
        }
      />
      <CreateClientDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        customerId={squareCustomerId}
        customerName={name}
      />
      <LinkBusinessDialog
        open={businessOpen}
        onOpenChange={setBusinessOpen}
        customerName={name}
        isLinking={linkBusiness.isPending}
        onSelect={linkToBusiness}
      />
      <LinkClientDialog
        open={ownerOpen}
        onOpenChange={setOwnerOpen}
        title='Who owns the new business?'
        description={`Pick the client who owns the business. It is created with the name "${name}" and linked to this Square customer.`}
        onSelect={(accountId) => {
          setOwnerOpen(false);
          setOwnerId(accountId);
        }}
      />
      {ownerId !== null && (
        <CreateBusinessDialog
          key={ownerId}
          open
          onOpenChange={(o) => !o && setOwnerId(null)}
          accountId={ownerId}
          defaultName={name}
          onSuccess={(businessId) => {
            setOwnerId(null);
            linkToBusiness(businessId);
          }}
        />
      )}
    </span>
  );
}
