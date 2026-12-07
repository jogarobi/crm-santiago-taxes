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
import { useLinkSquareCustomer } from '@/hooks/use-square-customers';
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
  name: string;
}) {
  const { can } = usePermissions();
  const link = useLinkSquareCustomer();
  const [linkOpen, setLinkOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  if (!can('client', 'update')) return null;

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
    </span>
  );
}
