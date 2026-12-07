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
import { TasksTab } from '@/components/client-profile/TasksTab';
import { RelationshipsTab } from '@/components/client-profile/RelationshipsTab';
import { CasesPanel } from '@/components/cases/CasesPanel';
import { OpenCaseDialog } from '@/components/cases/OpenCaseDialog';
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
  { value: 'cases', label: 'Cases' },
  { value: 'logins', label: 'Logins' },
  { value: 'businesses', label: 'Businesses' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'appointments', label: 'Appointments' },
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
  const tabs = TABS.filter((t) => t.value !== 'logins' || can('login', 'read'));

  // Dialogs opened from the summary header and the History tab.
  const [createNoteDialogOpen, setCreateNoteDialogOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [logTouchpointType, setLogTouchpointType] = useState<
    TouchpointType | undefined
  >();
  const [logTouchpointDialogOpen, setLogTouchpointDialogOpen] = useState(false);
  const [createTaskDialogOpen, setCreateTaskDialogOpen] = useState(false);
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [openCaseDialogOpen, setOpenCaseDialogOpen] = useState(false);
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
        onNewTask={() => setCreateTaskDialogOpen(true)}
        onOpenCase={() => setOpenCaseDialogOpen(true)}
        onBookAppointment={() => setAppointmentDialogOpen(true)}
        onEdit={() => setEditClientDialogOpen(true)}
        onManageContacts={() => setManageContactsDialogOpen(true)}
        onFlag={() => setFlagDialogOpen(true)}
        onRemoveFlag={() =>
          updateAccount.mutate({ id: accountId, data: { flag: null } })
        }
        onDelete={() => setDeleteClientDialogOpen(true)}
      />

      <CasesPanel
        accountId={accountId}
        variant='panel'
        onOpenCase={() => setOpenCaseDialogOpen(true)}
      />

      <Tabs defaultValue='activity-overview' className='w-full'>
        <TabsList className='mb-5 h-auto w-full justify-start gap-2 overflow-x-auto p-2'>
          {tabs.map((t) => (
            <TabsTrigger
              key={t.value}
              className='h-10 cursor-pointer'
              value={t.value}
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='activity-overview'>
          <OverviewTab account={account} contacts={contacts} />
        </TabsContent>
        <TabsContent value='history'>
          <HistoryTab
            accountId={accountId}
            onLogContact={() => openLogTouchpoint()}
            onAddNote={() => setCreateNoteDialogOpen(true)}
            onNoteClick={setSelectedNote}
          />
        </TabsContent>
        <TabsContent value='cases'>
          <CasesPanel
            accountId={accountId}
            variant='full'
            onOpenCase={() => setOpenCaseDialogOpen(true)}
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
        <TabsContent value='relationships'>
          <RelationshipsTab accountId={accountId} />
        </TabsContent>
      </Tabs>

      <OpenCaseDialog
        open={openCaseDialogOpen}
        onOpenChange={setOpenCaseDialogOpen}
        accountId={accountId}
      />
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
