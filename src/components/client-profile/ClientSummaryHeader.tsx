'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BriefcaseIcon,
  Building2Icon,
  CalendarIcon,
  CalendarPlusIcon,
  CheckIcon,
  CopyIcon,
  CreditCardIcon,
  Edit2Icon,
  FlagIcon,
  IdCardIcon,
  ListTodoIcon,
  MailIcon,
  MoreHorizontalIcon,
  PhoneIcon,
  PhoneCallIcon,
  StickyNoteIcon,
  TrashIcon,
  UsersIcon,
  ClockIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAccountSummary } from '@/hooks/use-account-summary';
import { fmtDate, fmtDateTime } from '@/lib/dates';
import { formatPhoneNumber } from '@/lib/utils/phone';
import { toTitleCase } from '@/lib/utils/string';
import type { Account } from '@/lib/types/account';
import type { AccountContact } from '@/lib/types/account-contact';
import type { Business } from '@/lib/types/business';

function latest(
  contacts: AccountContact[] | undefined,
  kind: 'phone' | 'email',
) {
  return contacts
    ?.filter((c) => c.contactType.toLowerCase().includes(kind))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.contactValue;
}

function CopyValue({
  icon,
  value,
  display,
  href,
}: {
  icon: React.ReactNode;
  value?: string;
  display?: string;
  href?: string;
}) {
  const [copied, setCopied] = useState(false);

  if (!value) {
    return (
      <span className='flex items-center gap-2 text-neutral-400'>
        {icon}
        Not available
      </span>
    );
  }

  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <span className='group flex items-center gap-2'>
      {icon}
      {href ? (
        <a href={href} className='hover:text-purple hover:underline'>
          {display ?? value}
        </a>
      ) : (
        <span>{display ?? value}</span>
      )}
      <button
        type='button'
        onClick={copy}
        title='Copy'
        className='cursor-pointer text-neutral-400 opacity-0 transition-opacity hover:text-purple group-hover:opacity-100 focus:opacity-100'
      >
        {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
      </button>
    </span>
  );
}

function Stat({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className='flex min-w-0 items-start gap-2'>
      <span className='mt-0.5 text-neutral-400'>{icon}</span>
      <div className='min-w-0'>
        <p className='text-xs text-neutral-500'>{label}</p>
        <div className='truncate text-sm font-medium text-neutral-800'>
          {children}
        </div>
      </div>
    </div>
  );
}

function money(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(
    cents / 100,
  );
}

/**
 * Sticky header on the client profile: identity, contact details, linked
 * businesses, who is working on the client, next appointment, last payment and
 * quick actions.
 */
export function ClientSummaryHeader({
  account,
  contacts,
  businesses,
  onLogCall,
  onAddNote,
  onNewTask,
  onOpenCase,
  onBookAppointment,
  onEdit,
  onManageContacts,
  onFlag,
  onRemoveFlag,
  onDelete,
}: {
  account: Account;
  contacts: AccountContact[] | undefined;
  businesses: Business[] | undefined;
  onLogCall: () => void;
  onAddNote: () => void;
  onNewTask: () => void;
  onOpenCase: () => void;
  onBookAppointment: () => void;
  onEdit: () => void;
  onManageContacts: () => void;
  onFlag: () => void;
  onRemoveFlag: () => void;
  onDelete: () => void;
}) {
  const { data: summary, isLoading } = useAccountSummary(account.id);
  const phone = latest(contacts, 'phone');
  const email = latest(contacts, 'email');
  const name = toTitleCase(`${account.firstName} ${account.lastName}`);
  const pending = isLoading ? '…' : null;

  return (
    <div className='sticky top-0 z-20 -mx-1 flex flex-col gap-3 bg-neutral-50 px-1 pt-1 pb-2'>
      {account.flag && (
        <div className='flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3'>
          <FlagIcon className='mt-0.5 size-4 shrink-0 text-red-500' />
          <p className='flex-1 text-sm text-red-800'>{account.flag}</p>
          <button
            onClick={onFlag}
            className='shrink-0 cursor-pointer text-xs font-medium text-red-500 hover:text-red-700'
          >
            Edit
          </button>
          <button
            onClick={onRemoveFlag}
            className='shrink-0 cursor-pointer text-xs font-medium text-red-500 hover:text-red-700'
          >
            Remove
          </button>
        </div>
      )}

      <div className='flex flex-col gap-5 rounded-xl border bg-white p-6'>
        <div className='flex items-start gap-5'>
          <div className='flex size-14 shrink-0 items-center justify-center rounded-full bg-purple text-xl font-semibold text-white'>
            {(account.firstName[0] ?? '') + (account.lastName[0] ?? '')}
          </div>

          <div className='flex min-w-0 flex-1 flex-col gap-2'>
            <div className='flex items-center gap-2'>
              <h1 className='truncate text-2xl font-bold'>{name}</h1>
              {account.flag && (
                <FlagIcon
                  className='size-4 shrink-0 text-red-500'
                  aria-label='Flagged'
                />
              )}
            </div>
            <div className='flex flex-wrap items-center gap-x-6 gap-y-1.5 text-[15px]'>
              <CopyValue
                icon={<PhoneIcon size={15} />}
                value={phone}
                display={phone ? formatPhoneNumber(phone) : undefined}
                href={phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined}
              />
              <CopyValue
                icon={<MailIcon size={15} />}
                value={email}
                href={email ? `mailto:${email}` : undefined}
              />
              {account.ssnLastFour && (
                <span className='flex items-center gap-2'>
                  <IdCardIcon size={16} />
                  SSN •{account.ssnLastFour}
                </span>
              )}
            </div>
            {businesses && businesses.length > 0 && (
              <div className='flex flex-wrap gap-2'>
                {businesses.map((b) => (
                  <Link
                    key={b.id}
                    href={`/clients/${account.id}/businesses/${b.id}`}
                    className='flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm text-purple hover:bg-purple/5'
                  >
                    <Building2Icon size={13} />
                    {b.registeredName}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline' size='icon' aria-label='More actions'>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuItem className='cursor-pointer' onClick={onEdit}>
                <Edit2Icon /> Edit client
              </DropdownMenuItem>
              <DropdownMenuItem
                className='cursor-pointer'
                onClick={onManageContacts}
              >
                <PhoneIcon /> Manage contacts
              </DropdownMenuItem>
              <DropdownMenuItem className='cursor-pointer' onClick={onFlag}>
                <FlagIcon /> {account.flag ? 'Edit flag' : 'Flag'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className='cursor-pointer text-red-700 focus:text-red-700'
                onClick={onDelete}
              >
                <TrashIcon className='text-red-700' /> Delete client
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className='grid grid-cols-2 gap-4 border-t pt-4 lg:grid-cols-4'>
          <Stat icon={<UsersIcon size={16} />} label='Working on it'>
            {pending ??
              (summary && summary.workingOn.length > 0
                ? summary.workingOn.map((s) => s.name).join(', ')
                : 'No one assigned')}
            {summary && summary.openTasks > 0 && (
              <span className='ml-1 font-normal text-neutral-500'>
                ({summary.openTasks} open task
                {summary.openTasks === 1 ? '' : 's'})
              </span>
            )}
          </Stat>
          <Stat icon={<CalendarIcon size={16} />} label='Next appointment'>
            {pending ??
              (summary?.nextAppointment
                ? `${fmtDateTime(summary.nextAppointment.startAt)}${
                    summary.nextAppointment.service
                      ? ` · ${summary.nextAppointment.service}`
                      : ''
                  }`
                : 'None scheduled')}
          </Stat>
          <Stat icon={<CreditCardIcon size={16} />} label='Last payment'>
            {pending ??
              (summary?.lastPayment
                ? `${money(summary.lastPayment.amountCents, summary.lastPayment.currency)} on ${fmtDate(summary.lastPayment.at)}`
                : account.squareId
                  ? 'None found'
                  : 'Not linked to Square')}
          </Stat>
          <Stat icon={<ClockIcon size={16} />} label='Last contact'>
            {pending ??
              (summary?.lastContactAt
                ? fmtDateTime(summary.lastContactAt)
                : 'Never')}
          </Stat>
        </div>

        <div className='flex flex-wrap gap-2'>
          <Button
            variant='outline'
            size='sm'
            className='cursor-pointer'
            onClick={onLogCall}
          >
            <PhoneCallIcon /> Log call
          </Button>
          <Button
            variant='outline'
            size='sm'
            className='cursor-pointer'
            onClick={onAddNote}
          >
            <StickyNoteIcon /> Add note
          </Button>
          <Button
            variant='outline'
            size='sm'
            className='cursor-pointer'
            onClick={onNewTask}
          >
            <ListTodoIcon /> New task
          </Button>
          <Button
            variant='outline'
            size='sm'
            className='cursor-pointer'
            onClick={onOpenCase}
          >
            <BriefcaseIcon /> Open case
          </Button>
          <Button
            variant='outline'
            size='sm'
            className='cursor-pointer'
            onClick={onBookAppointment}
          >
            <CalendarPlusIcon /> Book appointment
          </Button>
        </div>
      </div>
    </div>
  );
}
