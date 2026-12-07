'use client';

import { use, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAccount, useUpdateAccount } from '@/hooks/use-accounts';
import { useAccountContacts } from '@/hooks/use-account-contact';
import { useBusinesses } from '@/hooks/use-businesses';
import { usePermissions } from '@/hooks/use-permissions';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { HistoryTab } from '@/components/HistoryTab';
import { LoginsTab } from '@/components/LoginsTab';
import { ClientSummaryHeader } from '@/components/client-profile/ClientSummaryHeader';
import { OverviewTab } from '@/components/client-profile/OverviewTab';
import { AppointmentsTab } from '@/components/client-profile/AppointmentsTab';
import { BusinessesTab } from '@/components/client-profile/BusinessesTab';
import { PaymentsTab } from '@/components/client-profile/PaymentsTab';
import { TasksTab } from '@/components/client-profile/TasksTab';
import { RelationshipsTab } from '@/components/client-profile/RelationshipsTab';
import { WorkPanel } from '@/components/tasks/WorkPanel';
import { AppointmentDialog } from '@/components/AppointmentDialog';
import { CreateNoteDialog } from '@/components/CreateNoteDialog';
import { NoteDetailDialog } from '@/components/NoteDetailDialog';
import { EditClientDialog } from '@/components/EditClientDialog';
import { DeleteClientDialog } from '@/components/DeleteClientDialog';
import { ManageContactsDialog } from '@/components/ManageContactsDialog';
import { SetFlagDialog } from '@/components/SetFlagDialog';
import { LogTouchpointDialog } from '@/components/LogTouchpointDialog';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';
import type { Note } from '@/lib/types/note';
import type { TouchpointType } from '@/lib/types/touchpoint';

type Props = {
  params: Promise<{ id: string }>;
};

const TABS = [
  { value: 'activity-overview', label: 'Overview' },
  { value: 'history', label: 'History' },
  { value: 'logins', label: 'Logins' },
  { value: 'businesses', label: 'Businesses' },
  { value: 'tasks', label: 'Work' },
  { value: 'appointments', label: 'Appointments' },
  { value: 'payments', label: 'Payments' },
  { value: 'relationships', label: 'Relationships' },
];

export default function AccountDetailPage({ params }: Props) {
  const { id } = use(params);
  const accountId = parseInt(id);
  const { data: account, isLoading, error } = useAccount(accountId);
  const { data: contacts } = useAccountContacts(accountId);
  const { data: businesses } = useBusinesses(accountId);
  const updateAccount = useUpdateAccount();
  const { can } = usePermissions();
  const canReadPayments = can('payment', 'read');
  const tabs = TABS.filter(
    (tab) =>
      (tab.value !== 'logins' || can('login', 'read')) &&
      (tab.value !== 'payments' || canReadPayments),
  );

  const [activeTab, setActiveTab] = useState('activity-overview');

  // Dialogs opened from the summary header and the History tab.
  const [createNoteDialogOpen, setCreateNoteDialogOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [logTouchpointType, setLogTouchpointType] = useState<
    TouchpointType | undefined
  >();
  const [logTouchpointDialogOpen, setLogTouchpointDialogOpen] = useState(false);
  const [createTaskDialogOpen, setCreateTaskDialogOpen] = useState(false);
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [editClientDialogOpen, setEditClientDialogOpen] = useState(false);
  const [deleteClientDialogOpen, setDeleteClientDialogOpen] = useState(false);
  const [manageContactsDialogOpen, setManageContactsDialogOpen] =
    useState(false);
  const [flagDialogOpen, setFlagDialogOpen] = useState(false);

  const openLogTouchpoint = (type?: TouchpointType) => {
    setLogTouchpointType(type);
    setLogTouchpointDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className='flex items-center justify-center p-8'>
        <Loader2 className='animate-spin' />
        <span className='ml-2'>Loading account...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className='p-8'>
        <div className='bg-red-50 border border-red-200 rounded-xl p-4'>
          <p className='text-red-800'>Error loading account: {error.message}</p>
        </div>
      </div>
    );
  }

  if (!account) {
    return (
      <div className='p-8'>
        <div className='bg-yellow-50 border border-yellow-200 rounded-xl p-4'>
          <p className='text-yellow-800'>Account not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-6 pt-3'>
      <ClientSummaryHeader
        account={account}
        contacts={contacts}
        businesses={businesses}
        onLogCall={() => openLogTouchpoint('Call')}
        onLogContact={() => openLogTouchpoint()}
        onAddNote={() => setCreateNoteDialogOpen(true)}
        onNewTask={
          activeTab === 'tasks'
            ? undefined
            : () => setCreateTaskDialogOpen(true)
        }
        onBookAppointment={() => setAppointmentDialogOpen(true)}
        onEdit={() => setEditClientDialogOpen(true)}
        onManageContacts={() => setManageContactsDialogOpen(true)}
        onFlag={() => setFlagDialogOpen(true)}
        onRemoveFlag={() =>
          updateAccount.mutate({ id: accountId, data: { flag: null } })
        }
        onDelete={() => setDeleteClientDialogOpen(true)}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className='w-full'>
        <TabsList className='mb-4 h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-0 border-b bg-transparent p-0'>
          {tabs.map((t) => (
            <TabsTrigger
              key={t.value}
              className='-mb-px h-10 flex-none shrink-0 cursor-pointer rounded-none border-b-2 border-transparent px-3 text-neutral-500 hover:text-neutral-900 data-[state=active]:border-brand data-[state=active]:bg-transparent data-[state=active]:text-neutral-900'
              value={t.value}
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='activity-overview' className='space-y-6'>
          <WorkPanel accountId={accountId} variant='strip' />
          <OverviewTab
            account={account}
            contacts={contacts}
            onEdit={() => setEditClientDialogOpen(true)}
            onManageContacts={() => setManageContactsDialogOpen(true)}
          />
        </TabsContent>
        <TabsContent value='history'>
          <HistoryTab
            accountId={accountId}
            onLogContact={() => openLogTouchpoint()}
            onAddNote={() => setCreateNoteDialogOpen(true)}
            onNoteClick={setSelectedNote}
          />
        </TabsContent>
        {can('login', 'read') && (
          <TabsContent value='logins'>
            <LoginsTab
              owner={{ accountId }}
              businesses={businesses?.map((b) => ({
                id: b.id,
                name: b.registeredName,
              }))}
            />
          </TabsContent>
        )}
        <TabsContent value='businesses'>
          <BusinessesTab accountId={accountId} />
        </TabsContent>
        <TabsContent value='tasks'>
          <TasksTab
            accountId={accountId}
            onNewTask={() => setCreateTaskDialogOpen(true)}
          />
        </TabsContent>
        <TabsContent value='appointments'>
          <AppointmentsTab accountId={accountId} />
        </TabsContent>
        {canReadPayments && (
          <TabsContent value='payments'>
            <PaymentsTab accountId={accountId} squareId={account.squareId} />
          </TabsContent>
        )}
        <TabsContent value='relationships'>
          <RelationshipsTab accountId={accountId} />
        </TabsContent>
      </Tabs>

      <CreateNoteDialog
        open={createNoteDialogOpen}
        onOpenChange={setCreateNoteDialogOpen}
        accountId={accountId}
      />
      <NoteDetailDialog
        open={selectedNote !== null}
        onOpenChange={(open) => !open && setSelectedNote(null)}
        note={selectedNote}
      />
      <LogTouchpointDialog
        open={logTouchpointDialogOpen}
        onOpenChange={setLogTouchpointDialogOpen}
        accountId={accountId}
        defaultType={logTouchpointType}
      />
      <CreateTaskDialog
        open={createTaskDialogOpen}
        onOpenChange={setCreateTaskDialogOpen}
        accountId={accountId}
      />
      <AppointmentDialog
        open={appointmentDialogOpen}
        onOpenChange={setAppointmentDialogOpen}
        defaultAccount={account}
      />
      <EditClientDialog
        open={editClientDialogOpen}
        onOpenChange={setEditClientDialogOpen}
        account={account}
      />
      <DeleteClientDialog
        open={deleteClientDialogOpen}
        onOpenChange={setDeleteClientDialogOpen}
        account={account}
      />
      <ManageContactsDialog
        open={manageContactsDialogOpen}
        onOpenChange={setManageContactsDialogOpen}
        accountId={accountId}
      />
      <SetFlagDialog
        open={flagDialogOpen}
        onOpenChange={setFlagDialogOpen}
        accountId={accountId}
        currentFlag={account.flag}
      />
    </div>
  );
}
