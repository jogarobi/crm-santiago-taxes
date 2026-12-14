'use client';

import { useState } from 'react';
import Link from 'next/link';
import { differenceInYears, format } from 'date-fns';
import {
  Building2Icon,
  CakeIcon,
  CalendarIcon,
  CalendarPlusIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  CreditCardIcon,
  Edit2Icon,
  FlagIcon,
  IdCardIcon,
  MailIcon,
  MapPinIcon,
  MessageSquarePlusIcon,
  MoreHorizontalIcon,
  PhoneCallIcon,
  PhoneIcon,
  PlusIcon,
  StickyNoteIcon,
  TrashIcon,
  UsersIcon,
  MessageSquareShareIcon,
  ClipboardCheckIcon,
} from 'lucide-react';
import { DueDiligenceDialog } from '@/components/due-diligence/DueDiligenceDialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { StaffName } from '@/components/StaffName';
import { IconBadge, type Tone } from '@/components/home/ui';
import { useAccountSummary } from '@/hooks/use-account-summary';
import { usePermissions } from '@/hooks/use-permissions';
import {
  useEnsureSquareCustomer,
  useUnlinkSquareCustomer,
} from '@/hooks/use-square-customers';
import {
  fmtBirthDate,
  fmtDate,
  fmtDateTime,
  parseBirthDate,
} from '@/lib/dates';
import { formatPhoneNumber } from '@/lib/utils/phone';
import { toTitleCase } from '@/lib/utils/string';
import { cn } from '@/lib/utils';
import type { Account } from '@/lib/types/account';
import { shareInChat } from '@/components/chat/chat-state';
import type { AccountContact } from '@/lib/types/account-contact';
import type { Business } from '@/lib/types/business';

/** Contacts of one kind, newest first. */
function ofKind(
  contacts: AccountContact[] | undefined,
  kind: 'phone' | 'email',
): string[] {
  return (contacts ?? [])
    .filter((c) => c.contactType.toLowerCase().includes(kind))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => c.contactValue);
}

/** A fact in the header's details row, or a quiet placeholder when missing. */
function Fact({
  icon,
  missing,
  children,
}: {
  icon: React.ReactNode;
  missing?: string;
  children?: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'flex min-w-0 items-center gap-1.5',
        missing && 'text-neutral-400',
      )}
    >
      <span
        className={cn(
          'shrink-0',
          missing ? 'text-neutral-300' : 'text-neutral-500',
        )}
      >
        {icon}
      </span>
      {missing ?? children}
    </span>
  );
}

/** "+2" after a phone or email when there are more; opens Manage contacts. */
function More({ count, onClick }: { count: number; onClick: () => void }) {
  if (count <= 0) return null;
  return (
    <button
      type='button'
      onClick={onClick}
      title='See all phones and emails'
      className='-ml-3 cursor-pointer rounded-full bg-neutral-100 px-1.5 text-xs font-medium text-neutral-600 tabular-nums hover:bg-brand-soft hover:text-brand'
    >
      +{count}
    </button>
  );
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
  if (!value) return null;
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <span className='group flex min-w-0 items-center gap-1.5'>
      <span className='shrink-0 text-neutral-500'>{icon}</span>
      {href ? (
        <a
          href={href}
          className='min-w-0 break-all hover:text-purple hover:underline'
        >
          {display ?? value}
        </a>
      ) : (
        <span>{display ?? value}</span>
      )}
      <button
        type='button'
        onClick={copy}
        title='Copy'
        className='shrink-0 cursor-pointer text-neutral-500 hover:text-purple sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
      >
        {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
      </button>
    </span>
  );
}

/** Create, link or unlink the client's Square customer. */
function SquareLinkAction({ account }: { account: Account }) {
  const { can } = usePermissions();
  const ensure = useEnsureSquareCustomer();
  const unlink = useUnlinkSquareCustomer();
  const [confirming, setConfirming] = useState(false);
  if (!can('client', 'update')) return null;

  const busy = ensure.isPending || unlink.isPending;
  const error = ensure.error ?? unlink.error;
  const linkClass =
    'cursor-pointer text-xs font-normal text-purple hover:underline disabled:cursor-wait disabled:opacity-60';

  if (!account.squareId) {
    return (
      <span className='block'>
        {ensure.isPending ? (
          <span className='text-xs font-normal text-neutral-600'>
            Creating in Square…
          </span>
        ) : confirming ? (
          // Writes to Square, so ask first. Mirrors "Disconnect from Square".
          <span className='block text-xs font-normal text-neutral-600'>
            Link a Square customer with the same phone or email, or create a
            new one?{' '}
            <button
              type='button'
              className={linkClass}
              disabled={busy}
              onClick={() =>
                ensure.mutate(account.id, {
                  onSettled: () => setConfirming(false),
                })
              }
            >
              Yes
            </button>{' '}
            <button
              type='button'
              className={linkClass}
              onClick={() => setConfirming(false)}
            >
              No
            </button>
          </span>
        ) : (
          <button
            type='button'
            className={linkClass}
            onClick={() => setConfirming(true)}
            title='Links an existing Square customer with the same phone or email, or creates one'
          >
            Create in Square
          </button>
        )}
        {error && (
          <span className='block text-xs font-normal text-red-600'>
            {error.message}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className='block'>
      {confirming ? (
        <span className='text-xs font-normal text-neutral-600'>
          Disconnect from Square? Their Square payments stop showing here.{' '}
          <button
            type='button'
            className={linkClass}
            disabled={busy}
            onClick={() =>
              unlink.mutate(account.id, {
                onSettled: () => setConfirming(false),
              })
            }
          >
            Yes
          </button>{' '}
          <button
            type='button'
            className={linkClass}
            onClick={() => setConfirming(false)}
          >
            No
          </button>
        </span>
      ) : (
        <button
          type='button'
          className={cn(linkClass, 'text-neutral-500')}
          onClick={() => setConfirming(true)}
        >
          Disconnect from Square
        </button>
      )}
      {error && (
        <span className='block text-xs font-normal text-red-600'>
          {error.message}
        </span>
      )}
    </span>
  );
}

function Stat({
  icon,
  tone,
  label,
  loading,
  empty,
  children,
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  loading: boolean;
  /** No value yet: the text reads as a quiet placeholder. */
  empty?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className='flex min-w-0 items-start gap-3'>
      <IconBadge tone={empty ? 'neutral' : tone} size='sm'>
        {icon}
      </IconBadge>
      <div className='flex min-w-0 flex-col gap-0.5'>
        <p className='text-xs font-medium tracking-wide text-neutral-500'>
          {label}
        </p>
        {loading ? (
          <Skeleton className='mt-0.5 h-4 w-20 max-w-full' />
        ) : (
          <div
            className={cn(
              'text-sm leading-snug',
              empty
                ? 'font-normal text-neutral-400'
                : 'font-medium text-neutral-900',
            )}
          >
            {children}
          </div>
        )}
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
 * Top of the client profile: identity, contact details, linked businesses, a
 * row of at-a-glance facts and quick actions.
 */
export function ClientSummaryHeader({
  account,
  contacts,
  businesses,
  onLogCall,
  onLogContact,
  onAddNote,
  onNewTask,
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
  /** Opens the contact dialog without a preset type. */
  onLogContact: () => void;
  onAddNote: () => void;
  onNewTask?: () => void;
  onBookAppointment: () => void;
  onEdit: () => void;
  onManageContacts: () => void;
  onFlag: () => void;
  onRemoveFlag: () => void;
  onDelete: () => void;
}) {
  const [interviewOpen, setInterviewOpen] = useState(false);
  const { data: summary, isLoading } = useAccountSummary(account.id);
  const phones = ofKind(contacts, 'phone');
  const emails = ofKind(contacts, 'email');
  const phone = phones[0];
  const email = emails[0]?.toLowerCase();
  const name = toTitleCase(`${account.firstName} ${account.lastName}`);
  // padStart guard: legacy rows stored zip as a number ("2746").
  const zip = account.zipCode ? String(account.zipCode).padStart(5, '0') : '';
  const address = [
    account.address ? toTitleCase(account.address) : '',
    [toTitleCase(account.city), account.state?.toUpperCase()]
      .filter(Boolean)
      .join(', '),
    zip,
  ]
    .filter(Boolean)
    .join(', ')
    .replace(/, (\d{5})$/, ' $1');
  const dob = parseBirthDate(account.dateOfBirth);

  return (
    <div className='flex flex-col gap-3'>
      <DueDiligenceDialog
        open={interviewOpen}
        onOpenChange={setInterviewOpen}
        client={toTitleCase(account.lastName)}
      />
      {account.flag && (
        <div className='flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3'>
          <FlagIcon className='mt-0.5 size-4 shrink-0 text-rose-500' />
          <p className='flex-1 text-sm text-rose-800'>{account.flag}</p>
          <button
            onClick={onFlag}
            className='shrink-0 cursor-pointer text-xs font-medium text-rose-600 hover:text-rose-800'
          >
            Edit
          </button>
          <button
            onClick={onRemoveFlag}
            className='shrink-0 cursor-pointer text-xs font-medium text-rose-600 hover:text-rose-800'
          >
            Remove
          </button>
        </div>
      )}

      <div className='flex flex-col gap-4 rounded-xl border bg-white p-4 sm:p-6'>
        <div className='flex flex-wrap items-start gap-4'>
          <div className='flex size-12 shrink-0 items-center justify-center rounded-full bg-purple/10 text-lg font-semibold text-purple sm:size-14 sm:text-xl'>
            {(account.firstName[0] ?? '') + (account.lastName[0] ?? '')}
          </div>

          <div className='flex min-w-0 flex-1 basis-44 flex-col gap-1.5'>
            <div className='flex items-center gap-2'>
              <h1 className='min-w-0 break-words text-2xl font-semibold tracking-tight text-neutral-900'>
                {name}
              </h1>
              {account.flag && (
                <FlagIcon
                  className='size-4 shrink-0 text-rose-500'
                  aria-label='Flagged'
                />
              )}
            </div>
            <p className='text-sm text-neutral-500'>
              Client since {format(new Date(account.createdAt), 'MMM yyyy')}
              {' · '}added by <StaffName id={account.createdBy} />
            </p>
            <div className='mt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-neutral-700'>
              {phone ? (
                <CopyValue
                  icon={<PhoneIcon size={14} />}
                  value={phone}
                  display={formatPhoneNumber(phone)}
                  href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                />
              ) : (
                <Fact icon={<PhoneIcon size={14} />} missing='No phone' />
              )}
              <More count={phones.length - 1} onClick={onManageContacts} />
              {email ? (
                <CopyValue
                  icon={<MailIcon size={14} />}
                  value={email}
                  href={`mailto:${email}`}
                />
              ) : (
                <Fact icon={<MailIcon size={14} />} missing='No email' />
              )}
              <More count={emails.length - 1} onClick={onManageContacts} />
              {address ? (
                <CopyValue icon={<MapPinIcon size={14} />} value={address} />
              ) : (
                <Fact icon={<MapPinIcon size={14} />} missing='No address' />
              )}
              <Fact
                icon={<CakeIcon size={14} />}
                missing={dob ? undefined : 'No date of birth'}
              >
                {dob &&
                  `${fmtBirthDate(account.dateOfBirth)} (${differenceInYears(new Date(), dob)})`}
              </Fact>
              <Fact
                icon={<IdCardIcon size={14} />}
                missing={account.ssnLastFour ? undefined : 'No SSN'}
              >
                <span className='tabular-nums'>SSN •{account.ssnLastFour}</span>
              </Fact>
            </div>
            {businesses && businesses.length > 0 && (
              <div className='mt-1 flex flex-wrap gap-2'>
                {businesses.map((b) => (
                  <Link
                    key={b.id}
                    href={`/clients/${account.id}/businesses/${b.id}`}
                    className='flex max-w-full items-center gap-1.5 rounded-full bg-purple/5 px-2.5 py-0.5 text-sm text-purple ring-1 ring-purple/15 hover:bg-purple/10'
                  >
                    <Building2Icon size={13} className='shrink-0' />
                    <span className='truncate'>{b.registeredName}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className='flex w-full flex-wrap items-center gap-2 md:w-auto'>
            <Button
              variant='outline'
              className='cursor-pointer'
              onClick={onLogContact}
            >
              <MessageSquarePlusIcon /> Log touchpoint
            </Button>
            {onNewTask && (
              <Button className='cursor-pointer' onClick={onNewTask}>
                <PlusIcon /> New work item
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant='outline' size='icon' aria-label='More actions'>
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                <DropdownMenuItem onClick={onLogCall}>
                  <PhoneCallIcon /> Log call
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onAddNote}>
                  <StickyNoteIcon /> Add note
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onBookAppointment}>
                  <CalendarPlusIcon /> Book appointment
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    shareInChat({ entityType: 'client', entityId: account.id, label: name })
                  }
                >
                  <MessageSquareShareIcon /> Share in chat
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setInterviewOpen(true)}>
                  <ClipboardCheckIcon /> Due diligence interview
                </DropdownMenuItem>
                <DropdownMenuSeparator />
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
        </div>

        <div className='-mx-4 -mb-4 grid grid-cols-2 gap-x-4 gap-y-5 rounded-b-xl border-t bg-neutral-50/60 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:px-6 xl:grid-cols-4'>
          <Stat
            loading={isLoading}
            empty={!summary || summary.workingOn.length === 0}
            tone='purple'
            icon={<UsersIcon size={14} />}
            label='Assigned to'
          >
            {summary && summary.workingOn.length > 0
              ? summary.workingOn.map((s) => s.name.split(' ')[0]).join(', ')
              : 'No one assigned'}
            {summary && summary.openTasks > 0 && (
              <span className='ml-1 font-normal text-neutral-500'>
                · {summary.openTasks} open
              </span>
            )}
          </Stat>
          <Stat
            loading={isLoading}
            empty={!summary?.nextAppointment}
            tone='blue'
            icon={<CalendarIcon size={14} />}
            label='Next appointment'
          >
            {summary?.nextAppointment
              ? `${fmtDateTime(summary.nextAppointment.startAt)}${summary.nextAppointment.service ? ` · ${summary.nextAppointment.service}` : ''}`
              : 'None scheduled'}
          </Stat>
          <Stat
            loading={isLoading}
            empty={!summary?.lastPayment}
            tone='green'
            icon={<CreditCardIcon size={14} />}
            label='Last payment'
          >
            {summary?.lastPayment
              ? `${money(summary.lastPayment.amountCents, summary.lastPayment.currency)} · ${fmtDate(summary.lastPayment.at)}`
              : account.squareId
                ? 'None found'
                : 'Not linked to Square'}
            <SquareLinkAction account={account} />
          </Stat>
          <Stat
            loading={isLoading}
            empty={!summary?.lastContactAt}
            tone='amber'
            icon={<ClockIcon size={14} />}
            label='Last touchpoint'
          >
            {summary?.lastContactAt
              ? fmtDateTime(summary.lastContactAt)
              : 'Never'}
          </Stat>
        </div>
      </div>
    </div>
  );
}
