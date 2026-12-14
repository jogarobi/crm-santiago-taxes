'use client';

import { use, useState } from 'react';
import {
  useBusiness,
  useBusinessAccounts,
  useAddBusinessAccount,
  useRemoveBusinessAccount,
} from '@/hooks/use-businesses';
import { useAccounts } from '@/hooks/use-accounts';
import {
  Building2Icon,
  ClockIcon,
  Edit2Icon,
  Loader2,
  PlusIcon,
  TrashIcon,
  XIcon,
  LinkIcon,
  IdCardIcon,
  MoreHorizontalIcon,
  MessageSquarePlusIcon,
  MapPinIcon,
  StickyNoteIcon,
  MessageSquareShareIcon,
  ClipboardCheckIcon,
} from 'lucide-react';
import { shareInChat } from '@/components/chat/chat-state';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EntityBadge } from '@/components/EntityBadge';
import { toTitleCase } from '@/lib/utils/string';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import {
  ProfileTabsList,
  ProfileTabsTrigger,
} from '@/components/client-profile/ProfileTabs';
import { DueDiligenceDialog } from '@/components/due-diligence/DueDiligenceDialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { HistoryTab } from '@/components/HistoryTab';
import { LoginsTab } from '@/components/LoginsTab';
import { usePermissions } from '@/hooks/use-permissions';
import { CreateNoteDialog } from '@/components/CreateNoteDialog';
import { NoteDetailDialog } from '@/components/NoteDetailDialog';
import { EditBusinessDialog } from '@/components/EditBusinessDialog';
import { DeleteBusinessDialog } from '@/components/DeleteBusinessDialog';
import { LogTouchpointDialog } from '@/components/LogTouchpointDialog';
import { WorkPanel } from '@/components/tasks/WorkPanel';
import { BusinessSquareLink } from '@/components/BusinessSquareLink';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';
import { RecentActivity } from '@/components/client-profile/RecentActivity';
import { TasksList } from '@/components/TasksList';
import type { Note } from '@/lib/types/note';
import { fmtDate } from '@/lib/dates';
import { StaffName } from '@/components/StaffName';

function formatEIN(ein: string): string {
  const cleaned = ein.replace(/\D/g, '');
  if (cleaned.length === 9) {
    return `${cleaned.slice(0, 2)}-${cleaned.slice(2)}`;
  }
  return ein;
}

function getTimeUntilAnniversary(establishedDate: string): string {
  const established = new Date(establishedDate);
  const today = new Date();

  let nextAnniversary = new Date(
    today.getFullYear(),
    established.getMonth(),
    established.getDate(),
  );

  if (nextAnniversary < today) {
    nextAnniversary = new Date(
      today.getFullYear() + 1,
      established.getMonth(),
      established.getDate(),
    );
  }

  const monthsDiff =
    (nextAnniversary.getFullYear() - today.getFullYear()) * 12 +
    (nextAnniversary.getMonth() - today.getMonth());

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

type Props = {
  params: Promise<{ id: string; businessId: string }>;
};

export default function BusinessDetailPage({ params }: Props) {
  const { id, businessId } = use(params);
  const accountId = parseInt(id);
  const businessIdInt = parseInt(businessId);

  const {
    data: business,
    isLoading,
    error,
  } = useBusiness(accountId, businessIdInt);

  const { data: linkedAccounts, isLoading: linkedAccountsLoading } =
    useBusinessAccounts(businessIdInt);

  const addBusinessAccount = useAddBusinessAccount();
  const { can } = usePermissions();
  const removeBusinessAccount = useRemoveBusinessAccount();

  const [interviewOpen, setInterviewOpen] = useState(false);
  const [addAccountDialogOpen, setAddAccountDialogOpen] = useState(false);
  const [accountSearch, setAccountSearch] = useState('');
  const { data: accountsData } = useAccounts(
    addAccountDialogOpen ? { search: accountSearch, pageSize: 10 } : undefined,
  );

  const [createNoteDialogOpen, setCreateNoteDialogOpen] = useState(false);
  const [editBusinessDialogOpen, setEditBusinessDialogOpen] = useState(false);
  const [deleteBusinessDialogOpen, setDeleteBusinessDialogOpen] =
    useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [noteDetailDialogOpen, setNoteDetailDialogOpen] = useState(false);
  const [logTouchpointDialogOpen, setLogTouchpointDialogOpen] = useState(false);
  const [createTaskDialogOpen, setCreateTaskDialogOpen] = useState(false);

  const [tab, setTab] = useState('overview');

  const handleNoteClick = (note: Note) => {
    setSelectedNote(note);
    setNoteDetailDialogOpen(true);
  };

  const handleNoteDetailDialogClose = (open: boolean) => {
    setNoteDetailDialogOpen(open);
    if (!open) {
      setSelectedNote(null);
    }
  };

  if (isLoading) {
    return (
      <div className='flex items-center justify-center p-8'>
        <Loader2 className='animate-spin' />
        <span className='ml-2'>Loading business...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className='p-8'>
        <div className='bg-red-50 border border-red-200 rounded-xl p-4'>
          <p className='text-red-800'>
            Error loading business: {error.message}
          </p>
        </div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className='p-8'>
        <div className='bg-yellow-50 border border-yellow-200 rounded-xl p-4'>
          <p className='text-yellow-800'>Business not found</p>
        </div>
      </div>
    );
  }

  // Linked people, primary owner first. Falls back to the owner alone for
  // businesses with no ClientBusiness rows.
  const primaryId = business.accountId ? Number(business.accountId) : null;
  const people = (
    linkedAccounts && linkedAccounts.length > 0
      ? linkedAccounts.map((l) => ({
          id: l.accountId,
          first: l.account.firstName,
          last: l.account.lastName,
          linked: true,
        }))
      : business.account?.id
        ? [
            {
              id: business.account.id,
              first: business.account.firstName,
              last: business.account.lastName,
              linked: false,
            },
          ]
        : []
  )
    .map((p) => ({
      ...p,
      name: toTitleCase(`${p.first} ${p.last}`),
      initials: `${p.first[0] ?? ''}${p.last[0] ?? ''}`,
      primary: p.id === primaryId,
    }))
    .sort((a, b) => Number(b.primary) - Number(a.primary));
  // padStart guard: legacy rows stored zip as a number.
  const zip = business.zipCode ? String(business.zipCode).padStart(5, '0') : '';
  const address = [
    business.address ? toTitleCase(business.address) : '',
    [toTitleCase(business.city), business.state?.toUpperCase()]
      .filter(Boolean)
      .join(', '),
    zip,
  ]
    .filter(Boolean)
    .join(', ')
    .replace(/, (\d{5})$/, ' $1');

  return (
    <div className='flex flex-col gap-6 pt-3'>
      <DueDiligenceDialog
        open={interviewOpen}
        onOpenChange={setInterviewOpen}
        client={toTitleCase(business.registeredName)}
      />
      <div className='flex flex-wrap items-start gap-4 rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs'>
        <div className='flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand sm:size-16'>
          <Building2Icon className='size-6 sm:size-7' strokeWidth={1.6} />
        </div>

        <div className='flex min-w-0 flex-1 basis-56 flex-col gap-1.5'>
          <h1 className='text-2xl font-semibold tracking-tight text-neutral-900'>
            {toTitleCase(business.registeredName)}
          </h1>
          <p className='flex flex-wrap items-center gap-x-1.5 text-sm text-neutral-500'>
            {business.establishedDate && (
              <>
                Incorporated {fmtDate(business.establishedDate)}
                <span aria-hidden='true'>·</span>
                <span className='inline-flex items-center gap-1'>
                  <ClockIcon size={13} />
                  Anniversary{' '}
                  {getTimeUntilAnniversary(
                    business.establishedDate,
                  ).toLowerCase()}
                </span>
                <span aria-hidden='true'>·</span>
              </>
            )}
            added {fmtDate(business.createdAt)} by{' '}
            <StaffName id={business.createdBy} />
          </p>
          <div className='mt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-neutral-700'>
            {business.entity?.name && (
              <EntityBadge name={business.entity.name} />
            )}
            {business.ein && (
              <span className='flex items-center gap-1.5 tabular-nums'>
                <IdCardIcon size={14} className='text-neutral-500' />
                EIN {formatEIN(business.ein)}
              </span>
            )}
            {address ? (
              <span className='flex min-w-0 items-center gap-1.5'>
                <MapPinIcon
                  size={14}
                  className='shrink-0 text-neutral-500'
                />
                {address}
              </span>
            ) : (
              <span className='flex items-center gap-1.5 text-neutral-400'>
                <MapPinIcon size={14} className='text-neutral-300' />
                No address
              </span>
            )}
            <BusinessSquareLink
              businessId={business.id}
              squareId={business.squareId ?? null}
            />
          </div>
        </div>

        <div className='flex shrink-0 items-center gap-2'>
          <Button
            variant='outline'
            className='cursor-pointer'
            onClick={() => setLogTouchpointDialogOpen(true)}
          >
            <MessageSquarePlusIcon /> Log touchpoint
          </Button>
          <Button
            className='cursor-pointer'
            onClick={() => setCreateTaskDialogOpen(true)}
          >
            <PlusIcon /> New work item
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline' size='icon' aria-label='More actions'>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuItem
                className='cursor-pointer'
                onClick={() => setCreateNoteDialogOpen(true)}
              >
                <StickyNoteIcon /> Add note
              </DropdownMenuItem>
              <DropdownMenuItem
                className='cursor-pointer'
                onClick={() =>
                  shareInChat({
                    entityType: 'business',
                    entityId: business.id,
                    label: toTitleCase(business.registeredName),
                  })
                }
              >
                <MessageSquareShareIcon /> Share in chat
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setInterviewOpen(true)}>
                <ClipboardCheckIcon /> Due diligence interview
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className='cursor-pointer'
                onClick={() => setEditBusinessDialogOpen(true)}
              >
                <Edit2Icon /> Edit business
              </DropdownMenuItem>
              <DropdownMenuItem
                className='cursor-pointer'
                onClick={() => setAddAccountDialogOpen(true)}
              >
                <LinkIcon /> Link person
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className='cursor-pointer text-red-700 focus:text-red-700'
                onClick={() => setDeleteBusinessDialogOpen(true)}
              >
                <TrashIcon className='text-red-700' /> Delete business
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Dialog
        open={addAccountDialogOpen}
        onOpenChange={(open) => {
          setAddAccountDialogOpen(open);
          if (!open) setAccountSearch('');
        }}
      >
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>Link Account to Business</DialogTitle>
          </DialogHeader>
          <div className='flex flex-col gap-4 py-2'>
            <input
              type='text'
              placeholder='Search accounts...'
              value={accountSearch}
              onChange={(e) => setAccountSearch(e.target.value)}
              className='border rounded-lg px-3 py-2 text-sm w-full focus:outline-none focus:ring-1 focus:ring-purple'
            />
            <div className='flex flex-col gap-1 max-h-64 overflow-y-auto'>
              {accountsData?.data.map((acct) => {
                const alreadyLinked = linkedAccounts?.some(
                  (l) => l.accountId === acct.id,
                );
                return (
                  <button
                    key={acct.id}
                    disabled={alreadyLinked || addBusinessAccount.isPending}
                    className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                      alreadyLinked
                        ? 'text-neutral-400 cursor-not-allowed bg-neutral-50'
                        : 'hover:bg-purple/5 hover:text-purple cursor-pointer'
                    }`}
                    onClick={() => {
                      if (alreadyLinked) return;
                      addBusinessAccount.mutate(
                        {
                          businessId: businessIdInt,
                          accountId: acct.id,
                        },
                        {
                          onSuccess: () => setAddAccountDialogOpen(false),
                        },
                      );
                    }}
                  >
                    <span>
                      {acct.firstName} {acct.lastName}
                    </span>
                    {alreadyLinked && (
                      <span className='text-xs text-neutral-400'>Linked</span>
                    )}
                  </button>
                );
              })}
              {accountsData?.data.length === 0 && (
                <p className='text-sm text-neutral-500 text-center py-4'>
                  No accounts found
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setAddAccountDialogOpen(false)}
              className='cursor-pointer'
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CreateNoteDialog
        open={createNoteDialogOpen}
        onOpenChange={setCreateNoteDialogOpen}
        businessId={businessIdInt}
      />
      <NoteDetailDialog
        open={noteDetailDialogOpen}
        onOpenChange={handleNoteDetailDialogClose}
        note={selectedNote}
      />
      <EditBusinessDialog
        open={editBusinessDialogOpen}
        onOpenChange={setEditBusinessDialogOpen}
        accountId={accountId}
        business={business}
      />
      <DeleteBusinessDialog
        open={deleteBusinessDialogOpen}
        onOpenChange={setDeleteBusinessDialogOpen}
        accountId={accountId}
        business={business}
      />
      <LogTouchpointDialog
        open={logTouchpointDialogOpen}
        onOpenChange={setLogTouchpointDialogOpen}
        accountId={accountId}
        businessId={businessIdInt}
      />
      <CreateTaskDialog
        open={createTaskDialogOpen}
        onOpenChange={setCreateTaskDialogOpen}
        businessId={businessIdInt}
      />

      <Tabs value={tab} onValueChange={setTab} className='w-full'>
        <ProfileTabsList>
          <ProfileTabsTrigger value='overview'>Overview</ProfileTabsTrigger>
          <ProfileTabsTrigger value='history'>History</ProfileTabsTrigger>
          <ProfileTabsTrigger value='tasks'>Work</ProfileTabsTrigger>
          {can('login', 'read') && (
            <ProfileTabsTrigger value='logins'>Logins</ProfileTabsTrigger>
          )}
        </ProfileTabsList>

        <TabsContent value='history'>
          <HistoryTab
            businessId={businessIdInt}
            onLogContact={() => setLogTouchpointDialogOpen(true)}
            onAddNote={() => setCreateNoteDialogOpen(true)}
            onNewWork={() => setCreateTaskDialogOpen(true)}
            onNoteClick={handleNoteClick}
          />
        </TabsContent>

        {can('login', 'read') && (
          <TabsContent value='logins'>
            <LoginsTab owner={{ businessId: businessIdInt }} />
          </TabsContent>
        )}

        <TabsContent value='tasks'>
          <TasksList
            businessId={businessIdInt}
            action={
              <Button
                className='h-9 cursor-pointer'
                onClick={() => setCreateTaskDialogOpen(true)}
              >
                <PlusIcon /> New work item
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value='overview'>
          <div className='grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
            <div className='flex min-w-0 flex-col gap-6'>
              <WorkPanel
                businessId={businessIdInt}
                variant='strip'
                onStart={() => setCreateTaskDialogOpen(true)}
                onLogTouchpoint={() => setLogTouchpointDialogOpen(true)}
                onAddNote={() => setCreateNoteDialogOpen(true)}
              />
              <RecentActivity
                businessId={businessIdInt}
                onSeeAll={() => setTab('history')}
                onNoteClick={handleNoteClick}
              />
            </div>
            <section className='flex min-w-0 flex-col gap-3 rounded-xl border bg-white p-5 sm:p-6'>
              <div className='flex items-center justify-between gap-2'>
                <h3 className='text-base font-semibold'>People</h3>
                <Button
                  variant='outline'
                  size='sm'
                  className='cursor-pointer'
                  onClick={() => setAddAccountDialogOpen(true)}
                >
                  <LinkIcon /> Link
                </Button>
              </div>
              {linkedAccountsLoading ? (
                <Loader2 className='size-4 animate-spin text-purple' />
              ) : people.length > 0 ? (
                <ul className='-mx-2 flex flex-col'>
                  {people.map((p) => (
                    <li
                      key={p.id}
                      className='group flex items-center gap-1 rounded-lg hover:bg-neutral-50'
                    >
                      <Link
                        href={`/clients/${p.id}`}
                        className='flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
                      >
                        <span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand'>
                          {p.initials}
                        </span>
                        <span className='min-w-0 flex-1'>
                          <span className='block truncate text-sm font-medium text-neutral-900 group-hover:text-brand'>
                            {p.name}
                          </span>
                          <span className='block text-xs text-neutral-500'>
                            {p.primary ? 'Primary owner' : 'Linked person'}
                          </span>
                        </span>
                      </Link>
                      {!p.primary && p.linked && (
                        <Button
                          variant='ghost'
                          size='icon'
                          className='size-8 shrink-0 cursor-pointer text-neutral-400 hover:text-red-600'
                          aria-label={`Unlink ${p.name}`}
                          title='Unlink person'
                          disabled={removeBusinessAccount.isPending}
                          onClick={() =>
                            removeBusinessAccount.mutate({
                              businessId: businessIdInt,
                              accountId: p.id,
                            })
                          }
                        >
                          <XIcon />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className='text-sm text-neutral-500'>
                  No one linked yet.
                </p>
              )}
            </section>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
