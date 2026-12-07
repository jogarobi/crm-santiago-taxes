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
  UserIcon,
  XIcon,
  LinkIcon,
  IdCardIcon,
  MoreHorizontalIcon,
  MessageSquarePlusIcon,
} from 'lucide-react';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EntityBadge, entityLabel } from '@/components/EntityBadge';
import { toTitleCase } from '@/lib/utils/string';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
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
import { CasesPanel } from '@/components/cases/CasesPanel';
import { OpenCaseDialog } from '@/components/cases/OpenCaseDialog';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';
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
  const [openCaseDialogOpen, setOpenCaseDialogOpen] = useState(false);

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

  return (
    <div className='flex flex-col gap-6 pt-3'>
      <div className='flex flex-wrap items-start gap-4 rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs'>
        <div className='flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand sm:size-16'>
          <Building2Icon className='size-6 sm:size-7' strokeWidth={1.6} />
        </div>

        <div className='flex min-w-0 flex-1 basis-56 flex-col gap-1.5'>
          <h1 className='text-2xl font-semibold tracking-tight text-neutral-900'>
            {business.registeredName}
          </h1>
          {business.establishedDate && (
            <p className='flex items-center gap-1.5 text-sm text-neutral-500'>
              Incorporated {fmtDate(business.establishedDate)}
              <span aria-hidden='true'>·</span>
              <ClockIcon size={13} />
              Anniversary{' '}
              {getTimeUntilAnniversary(business.establishedDate).toLowerCase()}
            </p>
          )}
          <div className='mt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-neutral-700'>
            {business.entity?.name && (
              <EntityBadge name={business.entity.name} />
            )}
            {business.ein && (
              <span className='flex items-center gap-1.5 tabular-nums'>
                <IdCardIcon size={14} className='text-neutral-400' />
                EIN {formatEIN(business.ein)}
              </span>
            )}
          </div>
          <div className='mt-1 flex flex-wrap gap-2'>
            {linkedAccounts && linkedAccounts.length > 0
              ? linkedAccounts.map((link) => (
                  <span
                    key={link.id}
                    className='flex max-w-full items-center gap-1.5 rounded-full bg-purple/5 py-0.5 pr-1 pl-2.5 text-sm text-purple ring-1 ring-purple/15'
                  >
                    <Link
                      href={`/clients/${link.account.id}`}
                      className='flex min-w-0 items-center gap-1.5 hover:underline'
                    >
                      <UserIcon size={13} className='shrink-0' />
                      <span className='truncate'>
                        {toTitleCase(
                          `${link.account.firstName} ${link.account.lastName}`,
                        )}
                      </span>
                    </Link>
                    <button
                      disabled={removeBusinessAccount.isPending}
                      className='flex size-5 cursor-pointer items-center justify-center rounded-full text-purple/50 transition-colors hover:bg-purple/10 hover:text-red-600 disabled:opacity-40'
                      aria-label={`Unlink ${link.account.firstName} ${link.account.lastName}`}
                      title='Unlink person'
                      onClick={() =>
                        removeBusinessAccount.mutate({
                          businessId: businessIdInt,
                          accountId: link.accountId,
                        })
                      }
                    >
                      <XIcon size={12} />
                    </button>
                  </span>
                ))
              : business.account?.id && (
                  <Link
                    href={`/clients/${business.account.id}`}
                    className='flex max-w-full items-center gap-1.5 rounded-full bg-purple/5 px-2.5 py-0.5 text-sm text-purple ring-1 ring-purple/15 hover:bg-purple/10'
                  >
                    <UserIcon size={13} className='shrink-0' />
                    <span className='truncate'>
                      {toTitleCase(
                        `${business.account.firstName} ${business.account.lastName}`,
                      )}
                    </span>
                  </Link>
                )}
          </div>
        </div>

        <div className='flex shrink-0 items-center gap-2'>
          <Button
            variant='outline'
            className='cursor-pointer'
            onClick={() => setLogTouchpointDialogOpen(true)}
          >
            <MessageSquarePlusIcon /> Log contact
          </Button>
          <Button
            className='cursor-pointer'
            onClick={() => setOpenCaseDialogOpen(true)}
          >
            <PlusIcon /> Open case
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

      <OpenCaseDialog
        open={openCaseDialogOpen}
        onOpenChange={setOpenCaseDialogOpen}
        businessId={businessIdInt}
      />

      <CasesPanel
        businessId={businessIdInt}
        variant='panel'
        onOpenCase={() => setOpenCaseDialogOpen(true)}
      />

      <Tabs defaultValue='overview' className='w-full'>
        <TabsList className='mb-5 h-auto w-full justify-start gap-2 overflow-x-auto p-2'>
          <TabsTrigger className='h-10 cursor-pointer' value='overview'>
            Overview
          </TabsTrigger>
          <TabsTrigger className='h-10 cursor-pointer' value='history'>
            History
          </TabsTrigger>
          <TabsTrigger className='h-10 cursor-pointer' value='cases'>
            Cases
          </TabsTrigger>
          {can('login', 'read') && (
            <TabsTrigger className='h-10 cursor-pointer' value='logins'>
              Logins
            </TabsTrigger>
          )}
          <TabsTrigger className='h-10 cursor-pointer' value='tasks'>
            Tasks
          </TabsTrigger>
        </TabsList>

        <TabsContent value='history'>
          <HistoryTab
            businessId={businessIdInt}
            onLogContact={() => setLogTouchpointDialogOpen(true)}
            onAddNote={() => setCreateNoteDialogOpen(true)}
            onNoteClick={handleNoteClick}
          />
        </TabsContent>

        <TabsContent value='cases'>
          <CasesPanel
            businessId={businessIdInt}
            variant='full'
            onOpenCase={() => setOpenCaseDialogOpen(true)}
          />
        </TabsContent>

        {can('login', 'read') && (
          <TabsContent value='logins'>
            <LoginsTab owner={{ businessId: businessIdInt }} />
          </TabsContent>
        )}

        <TabsContent value='tasks'>
          <div className='bg-white border rounded-xl p-6'>
            <div className='flex items-center justify-between mb-4'>
              <h3 className='text-lg font-semibold'>Tasks</h3>
              <Button
                className='cursor-pointer'
                onClick={() => setCreateTaskDialogOpen(true)}
              >
                <span>New Task</span>
                <PlusIcon />
              </Button>
            </div>

            <TasksList businessId={businessIdInt} />
          </div>
        </TabsContent>

        <TabsContent value='overview'>
          <div className='bg-white border rounded-xl p-6 flex flex-col gap-6'>
            <h3 className='text-lg font-semibold'>Business Details</h3>
            <div className='grid grid-cols-2 gap-6'>
              <div>
                <label className='text-sm text-neutral-500'>
                  Registered Name
                </label>
                <p className='font-medium text-[15px]'>
                  {business.registeredName}
                </p>
              </div>

              {business.account?.id && (
                <div>
                  <label className='text-sm text-neutral-500'>
                    Primary Owner
                  </label>
                  <button
                    className='block font-medium text-[15px] text-purple hover:underline text-left'
                    onClick={() => {
                      window.location.href = `/clients/${business.account!.id}`;
                    }}
                  >
                    {business.account.firstName} {business.account.lastName}
                  </button>
                </div>
              )}

              {business.entity?.name && (
                <div>
                  <label className='text-sm text-neutral-500'>
                    Entity Type
                  </label>
                  <p className='font-medium text-[15px]'>
                    {entityLabel(business.entity.name)}
                  </p>
                </div>
              )}

              {business.ein && (
                <div>
                  <label className='text-sm text-neutral-500'>EIN</label>
                  <p className='font-medium text-[15px]'>
                    {formatEIN(business.ein)}
                  </p>
                </div>
              )}

              {business.address && (
                <div>
                  <label className='text-sm text-neutral-500'>
                    Address Line
                  </label>
                  <p className='font-medium text-[15px]'>{business.address}</p>
                </div>
              )}

              {business.city && (
                <div>
                  <label className='text-sm text-neutral-500'>City</label>
                  <p className='font-medium text-[15px]'>{business.city}</p>
                </div>
              )}

              {business.state && (
                <div>
                  <label className='text-sm text-neutral-500'>State</label>
                  <p className='font-medium text-[15px]'>{business.state}</p>
                </div>
              )}

              {business.zipCode && (
                <div>
                  <label className='text-sm text-neutral-500'>Zip Code</label>
                  <p className='font-medium text-[15px]'>{business.zipCode}</p>
                </div>
              )}

              {business.establishedDate && (
                <div>
                  <label className='text-sm text-neutral-500'>
                    Established Date
                  </label>
                  <p className='font-medium text-[15px]'>
                    {fmtDate(business.establishedDate)}
                  </p>
                </div>
              )}

              <div>
                <label className='text-sm text-neutral-500'>Created At</label>
                <p className='font-medium text-[15px]'>
                  {fmtDate(business.createdAt)}
                </p>
              </div>

              <div>
                <label className='text-sm text-neutral-500'>Created By</label>
                <p className='font-medium text-[15px]'>
                  <StaffName id={business.createdBy} />
                </p>
              </div>

              {business.updatedAt && (
                <div>
                  <label className='text-sm text-neutral-500'>Updated At</label>
                  <p className='font-medium text-[15px]'>
                    {fmtDate(business.updatedAt)}
                  </p>
                </div>
              )}

              {business.updatedBy && (
                <div>
                  <label className='text-sm text-neutral-500'>Updated By</label>
                  <p className='font-medium text-[15px]'>
                    <StaffName id={business.updatedBy} />
                  </p>
                </div>
              )}
            </div>

            <div className='border-t pt-6'>
              <div className='flex items-center justify-between mb-4'>
                <h4 className='text-base font-semibold'>Associated Accounts</h4>
                <Button
                  variant='outline'
                  size='sm'
                  className='cursor-pointer'
                  onClick={() => setAddAccountDialogOpen(true)}
                >
                  <LinkIcon size={14} />
                  <span>Link Account</span>
                </Button>
              </div>

              {linkedAccountsLoading ? (
                <div className='flex items-center gap-2 text-neutral-500 text-sm py-2'>
                  <Loader2 size={14} className='animate-spin' />
                  <span>Loading accounts...</span>
                </div>
              ) : linkedAccounts && linkedAccounts.length > 0 ? (
                <div className='flex flex-col gap-2'>
                  {linkedAccounts.map((link) => {
                    const isPrimary =
                      link.accountId ===
                      parseInt(business.accountId?.toString() ?? '');
                    return (
                      <div
                        key={link.id}
                        className='flex items-center justify-between rounded-lg border px-4 py-3'
                      >
                        <div className='flex items-center gap-3'>
                          <div className='w-8 h-8 rounded-full bg-purple/10 flex items-center justify-center text-purple'>
                            <UserIcon size={15} />
                          </div>
                          <div>
                            <button
                              className='font-medium text-[15px] text-purple hover:underline'
                              onClick={() => {
                                window.location.href = `/clients/${link.account.id}`;
                              }}
                            >
                              {link.account.firstName} {link.account.lastName}
                            </button>
                            {isPrimary && (
                              <span className='ml-2 text-xs bg-purple/10 text-purple rounded-full px-2 py-0.5'>
                                Primary Owner
                              </span>
                            )}
                          </div>
                        </div>
                        {!isPrimary && (
                          <button
                            className='text-neutral-400 hover:text-red-500 transition-colors'
                            title='Remove association'
                            onClick={() =>
                              removeBusinessAccount.mutate({
                                businessId: businessIdInt,
                                accountId: link.accountId,
                              })
                            }
                          >
                            <XIcon size={16} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className='text-sm text-neutral-500'>
                  No accounts linked yet.
                </p>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
