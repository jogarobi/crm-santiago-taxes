'use client';

import { ChevronDownIcon, PencilIcon, PlusIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ServiceBadge } from '@/components/ServiceBadge';
import { StaffName } from '@/components/StaffName';
import {
  useAddClientService,
  useClientServices,
  useRemoveClientService,
  useServices,
} from '@/hooks/use-services';
import { fmtDate } from '@/lib/dates';
import { formatPhoneNumber } from '@/lib/utils/phone';
import type { Account } from '@/lib/types/account';
import type { AccountContact } from '@/lib/types/account-contact';

function Missing({ children = 'Not on file' }: { children?: string }) {
  return <span className='font-normal text-neutral-400'>{children}</span>;
}

/** One label / value row of the details list. */
function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className='grid gap-0.5 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4'>
      <dt className='text-sm text-neutral-500'>{label}</dt>
      <dd className='min-w-0 text-sm font-medium break-words text-neutral-900'>
        {children}
      </dd>
    </div>
  );
}

function ClientDetails({
  account,
  contacts,
  onEdit,
  onManageContacts,
}: {
  account: Account;
  contacts: AccountContact[] | undefined;
  onEdit?: () => void;
  onManageContacts?: () => void;
}) {
  const ofType = (kind: string) =>
    (contacts ?? []).filter((c) => c.contactType.toLowerCase().includes(kind));
  const phones = ofType('phone');
  const emails = ofType('email');
  // padStart guard: legacy rows stored zip as a number, dropping the leading
  // zero ("2746"). Remove once the DB backfill lands.
  const zip = account.zipCode ? String(account.zipCode).padStart(5, '0') : '';
  const cityLine = [
    [account.city, account.state].filter(Boolean).join(', '),
    zip,
  ]
    .filter(Boolean)
    .join(' ');
  const updated = account.updatedAt && account.updatedAt !== account.createdAt;

  return (
    <section className='flex min-w-0 flex-col rounded-xl border bg-white p-5 sm:p-6'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='text-base font-semibold'>Client details</h3>
        {onEdit && (
          <Button
            variant='ghost'
            size='sm'
            className='cursor-pointer text-neutral-600'
            onClick={onEdit}
          >
            <PencilIcon /> Edit
          </Button>
        )}
      </div>

      <dl className='mt-2 divide-y divide-neutral-100'>
        <Row label={phones.length > 1 ? 'Phones' : 'Phone'}>
          {phones.length ? (
            phones.map((c) => (
              <a
                key={c.id}
                href={`tel:${c.contactValue.replace(/[^\d+]/g, '')}`}
                className='block hover:text-purple hover:underline'
              >
                {formatPhoneNumber(c.contactValue)}
              </a>
            ))
          ) : (
            <Missing />
          )}
        </Row>
        <Row label={emails.length > 1 ? 'Emails' : 'Email'}>
          {emails.length ? (
            emails.map((c) => (
              <a
                key={c.id}
                href={`mailto:${c.contactValue}`}
                className='block break-all hover:text-purple hover:underline'
              >
                {c.contactValue}
              </a>
            ))
          ) : (
            <Missing />
          )}
        </Row>
        <Row label='Address'>
          {account.address || cityLine ? (
            <>
              {account.address && (
                <span className='block'>{account.address}</span>
              )}
              {cityLine && <span className='block'>{cityLine}</span>}
            </>
          ) : (
            <Missing />
          )}
        </Row>
        <Row label='Date of birth'>
          {account.dateOfBirth ? fmtDate(account.dateOfBirth) : <Missing />}
        </Row>
        <Row label='SSN'>
          {account.ssnLastFour ? (
            <span className='tabular-nums'>•••–••–{account.ssnLastFour}</span>
          ) : (
            <Missing />
          )}
        </Row>
      </dl>

      {onManageContacts && (
        <button
          type='button'
          className='mt-1 cursor-pointer self-start text-sm text-purple hover:underline'
          onClick={onManageContacts}
        >
          Manage phones and emails
        </button>
      )}

      <p className='mt-4 border-t pt-3 text-xs text-neutral-500'>
        Added {fmtDate(account.createdAt)} by{' '}
        <StaffName id={account.createdBy} />
        {updated && (
          <>
            {' · '}Updated {fmtDate(account.updatedAt)}
            {account.updatedBy && (
              <>
                {' '}
                by <StaffName id={account.updatedBy} />
              </>
            )}
          </>
        )}
      </p>
    </section>
  );
}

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

/** Client details and the services assigned to the client. */
export function OverviewTab({
  account,
  contacts,
  onEdit,
  onManageContacts,
}: {
  account: Account;
  contacts: AccountContact[] | undefined;
  onEdit?: () => void;
  onManageContacts?: () => void;
}) {
  return (
    <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'>
      <ClientDetails
        account={account}
        contacts={contacts}
        onEdit={onEdit}
        onManageContacts={onManageContacts}
      />
      <ClientServices accountId={account.id} />
    </div>
  );
}
