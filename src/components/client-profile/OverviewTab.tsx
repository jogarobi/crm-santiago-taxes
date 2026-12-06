'use client';

import { useState } from 'react';
import { BriefcaseIcon, ChevronDownIcon, PlusIcon, XIcon } from 'lucide-react';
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

/** Client details and the services assigned to the client. */
export function OverviewTab({
  account,
  contacts,
}: {
  account: Account;
  contacts: AccountContact[] | undefined;
}) {
  const accountId = account.id;
  const { data: clientServices } = useClientServices(accountId);
  const { data: allServicesData } = useServices({ isActive: true, limit: 100 });
  const addClientService = useAddClientService();
  const removeClientService = useRemoveClientService();
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);

  return (
    <div className='grid gap-6 lg:grid-cols-2'>
      {/* Left — Client Details */}
      <div className='bg-white border rounded-xl p-6 flex flex-col gap-6 min-w-0 overflow-hidden'>
        <h3 className='text-lg font-semibold'>Client Details</h3>
        <div className='grid grid-cols-1 gap-6 sm:grid-cols-2'>
          {account.address && (
            <div className='min-w-0'>
              <div className='text-sm text-neutral-500 flex items-center gap-1 mb-1'>
                <span>Address Line</span>
              </div>
              <p className='font-medium text-[15px] break-words'>
                {account.address}
              </p>
            </div>
          )}

          {account.city && (
            <div className='min-w-0'>
              <label className='text-sm text-neutral-500'>City</label>
              <p className='font-medium text-[15px] break-words'>
                {account.city}
              </p>
            </div>
          )}

          {account.state && (
            <div className='min-w-0'>
              <label className='text-sm text-neutral-500'>State</label>
              <p className='font-medium text-[15px] break-words'>
                {account.state}
              </p>
            </div>
          )}

          {account.zipCode && (
            <div className='min-w-0'>
              <label className='text-sm text-neutral-500'>Zip Code</label>
              {/* padStart guard: legacy rows stored zip as a number, dropping
                  the leading zero ("2746"). Remove once the DB backfill lands. */}
              <p className='font-medium text-[15px] break-words'>
                {String(account.zipCode).padStart(5, '0')}
              </p>
            </div>
          )}

          {account.ssnLastFour && (
            <div className='min-w-0'>
              <label className='text-sm text-neutral-500'>SSN (Last 4)</label>
              <p className='font-medium text-[15px] break-words'>
                {account.ssnLastFour}
              </p>
            </div>
          )}

          {contacts &&
            contacts.filter((c) =>
              c.contactType.toLowerCase().includes('email'),
            ).length > 0 && (
              <div className='min-w-0'>
                <label className='text-sm text-neutral-500'>
                  Email
                  {contacts.filter((c) =>
                    c.contactType.toLowerCase().includes('email'),
                  ).length > 1
                    ? 's'
                    : ''}
                </label>
                {contacts
                  .filter((c) => c.contactType.toLowerCase().includes('email'))
                  .map((c) => (
                    <p key={c.id} className='font-medium text-[15px] break-all'>
                      {c.contactValue}
                    </p>
                  ))}
              </div>
            )}

          {contacts &&
            contacts.filter((c) =>
              c.contactType.toLowerCase().includes('phone'),
            ).length > 0 && (
              <div className='min-w-0'>
                <label className='text-sm text-neutral-500'>
                  Phone
                  {contacts.filter((c) =>
                    c.contactType.toLowerCase().includes('phone'),
                  ).length > 1
                    ? 's'
                    : ''}
                </label>
                {contacts
                  .filter((c) => c.contactType.toLowerCase().includes('phone'))
                  .map((c) => (
                    <p
                      key={c.id}
                      className='font-medium text-[15px] break-words'
                    >
                      {formatPhoneNumber(c.contactValue)}
                    </p>
                  ))}
              </div>
            )}

          <div className='min-w-0'>
            <label className='text-sm text-neutral-500'>Date of Birth</label>
            <p className='font-medium text-[15px] break-words'>
              {fmtDate(account.dateOfBirth)}
            </p>
          </div>

          <div className='min-w-0'>
            <label className='text-sm text-neutral-500'>Created At</label>
            <p className='font-medium text-[15px] break-words'>
              {fmtDate(account.createdAt)}
            </p>
          </div>

          <div className='min-w-0'>
            <label className='text-sm text-neutral-500'>Created By</label>
            <p className='font-medium text-[15px] break-words'>
              <StaffName id={account.createdBy} />
            </p>
          </div>

          {account.updatedAt && (
            <div className='min-w-0'>
              <label className='text-sm text-neutral-500'>Updated At</label>
              <p className='font-medium text-[15px] break-words'>
                {fmtDate(account.updatedAt)}
              </p>
            </div>
          )}

          {account.updatedBy && (
            <div className='min-w-0'>
              <label className='text-sm text-neutral-500'>Updated By</label>
              <p className='font-medium text-[15px] break-words'>
                <StaffName id={account.updatedBy} />
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right — Services */}
      <div className='bg-white border rounded-xl p-6 flex flex-col gap-4'>
        <div className='flex items-center justify-between'>
          <div className='flex items-center gap-2'>
            <BriefcaseIcon size={16} className='text-neutral-500' />
            <h3 className='text-lg font-semibold'>Services</h3>
          </div>
          <div className='relative'>
            <button
              onClick={() => setServiceDropdownOpen((v) => !v)}
              className='flex items-center gap-1.5 text-sm text-purple border border-purple/30 rounded-lg px-3 py-1.5 hover:bg-purple/5 transition-colors cursor-pointer'
            >
              <PlusIcon size={13} />
              <span>Add</span>
              <ChevronDownIcon size={13} />
            </button>
            {serviceDropdownOpen && (
              <>
                <div
                  className='fixed inset-0 z-10'
                  onClick={() => setServiceDropdownOpen(false)}
                />
                <div className='absolute right-0 top-full mt-1 z-20 bg-white border rounded-xl shadow-lg py-1 w-64 max-h-72 overflow-y-auto'>
                  {allServicesData?.services
                    .filter(
                      (s) =>
                        !clientServices?.some((cs) => cs.serviceId === s.id),
                    )
                    .map((s) => (
                      <button
                        key={s.id}
                        className='w-full text-left px-4 py-2.5 text-sm hover:bg-purple/5 hover:text-purple transition-colors cursor-pointer'
                        onClick={() => {
                          addClientService.mutate({
                            accountId,
                            serviceId: s.id,
                          });
                          setServiceDropdownOpen(false);
                        }}
                      >
                        {s.name}
                      </button>
                    ))}
                  {allServicesData?.services.filter(
                    (s) => !clientServices?.some((cs) => cs.serviceId === s.id),
                  ).length === 0 && (
                    <p className='px-4 py-3 text-sm text-neutral-400'>
                      All services assigned
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {clientServices && clientServices.length > 0 ? (
          <div className='flex flex-col gap-2'>
            {clientServices.map((cs) => (
              <div
                key={cs.id}
                className='flex items-center justify-between rounded-lg border px-4 py-2.5 group'
              >
                <span className='text-sm font-medium'>{cs.service.name}</span>
                <button
                  className='text-neutral-300 hover:text-red-500 transition-colors'
                  title='Remove service'
                  onClick={() =>
                    removeClientService.mutate({
                      accountId,
                      serviceId: cs.serviceId,
                    })
                  }
                >
                  <XIcon size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className='flex flex-col items-center justify-center flex-1 py-12 text-neutral-400'>
            <BriefcaseIcon size={32} className='mb-3 text-neutral-200' />
            <p className='text-sm'>No services assigned yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
