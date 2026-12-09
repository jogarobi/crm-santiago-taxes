'use client';

import { ChevronDownIcon, PlusIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ServiceBadge } from '@/components/ServiceBadge';
import {
  useAddClientService,
  useClientServices,
  useRemoveClientService,
  useServices,
} from '@/hooks/use-services';
import { BusinessesCard } from '@/components/client-profile/BusinessesCard';
import { RelationshipsCard } from '@/components/client-profile/RelationshipsCard';
import { RecentActivity } from '@/components/client-profile/RecentActivity';
import { WorkPanel } from '@/components/tasks/WorkPanel';
import type { Account } from '@/lib/types/account';
import type { Note } from '@/lib/types/note';

function ClientServices({ accountId }: { accountId: number }) {
  const { data: clientServices } = useClientServices(accountId);
  const { data: allServicesData } = useServices({ isActive: true, limit: 100 });
  const addClientService = useAddClientService();
  const removeClientService = useRemoveClientService();
  const available =
    allServicesData?.services.filter(
      (s) => !clientServices?.some((cs) => cs.serviceId === s.id),
    ) ?? [];

  return (
    <section className='flex min-w-0 flex-col gap-3 rounded-xl border bg-white p-5 sm:p-6'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='text-base font-semibold'>Services</h3>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='outline' size='sm' className='cursor-pointer'>
              <PlusIcon /> Add <ChevronDownIcon className='opacity-60' />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='max-h-72 w-64'>
            {available.length === 0 ? (
              <p className='px-2 py-1.5 text-sm text-neutral-500'>
                All services assigned
              </p>
            ) : (
              available.map((s) => (
                <DropdownMenuItem
                  key={s.id}
                  className='cursor-pointer'
                  onClick={() =>
                    addClientService.mutate({ accountId, serviceId: s.id })
                  }
                >
                  <ServiceBadge name={s.name} variant='dot' />
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {clientServices && clientServices.length > 0 ? (
        <ul className='flex flex-wrap gap-2'>
          {clientServices.map((cs) => (
            <li
              key={cs.id}
              className='inline-flex max-w-full items-center gap-0.5'
            >
              <ServiceBadge name={cs.service.name} className='text-sm' />
              <button
                type='button'
                className='cursor-pointer rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-red-600'
                aria-label={`Remove ${cs.service.name}`}
                title='Remove service'
                onClick={() =>
                  removeClientService.mutate({
                    accountId,
                    serviceId: cs.serviceId,
                  })
                }
              >
                <XIcon size={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className='text-sm text-neutral-500'>
          No services yet. Add the ones this client uses.
        </p>
      )}
    </section>
  );
}

/**
 * What needs attention first (open work, recent activity), with the client's
 * services, businesses and relationships alongside. Contact details live in
 * the header.
 */
export function OverviewTab({
  account,
  onNewWork,
  onLogTouchpoint,
  onAddNote,
  onSeeHistory,
  onNoteClick,
}: {
  account: Account;
  onNewWork: () => void;
  onLogTouchpoint: () => void;
  onAddNote: () => void;
  onSeeHistory: () => void;
  onNoteClick?: (note: Note) => void;
}) {
  return (
    <div className='grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
      <div className='flex min-w-0 flex-col gap-6'>
        <WorkPanel
          accountId={account.id}
          variant='strip'
          onStart={onNewWork}
          onLogTouchpoint={onLogTouchpoint}
          onAddNote={onAddNote}
        />
        <RecentActivity
          accountId={account.id}
          onSeeAll={onSeeHistory}
          onNoteClick={onNoteClick}
        />
      </div>
      <div className='flex min-w-0 flex-col gap-4'>
        <ClientServices accountId={account.id} />
        <BusinessesCard accountId={account.id} />
        <RelationshipsCard accountId={account.id} />
      </div>
    </div>
  );
}
