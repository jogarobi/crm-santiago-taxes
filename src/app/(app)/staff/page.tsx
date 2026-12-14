'use client';

import { useState, useEffect } from 'react';
import { useStaff, useDeleteStaff, useCurrentStaff } from '@/hooks/use-staff';
import { useCreateConversation } from '@/hooks/use-chat';
import { openConversation } from '@/components/chat/chat-state';
import { toast } from 'sonner';
import { useCurrentUser } from '@/hooks/use-current-user';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { MobileList, MobileListItem } from '@/components/ui/mobile-list';
import { Button } from '@/components/ui/button';
import {
  Loader2,
  PlusIcon,
  UsersIcon,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldOffIcon,
} from 'lucide-react';
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from '@/components/ui/input-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { CreateStaffDialog } from '@/components/CreateStaffDialog';
import { EditStaffDialog } from '@/components/EditStaffDialog';
import { DeleteStaffDialog } from '@/components/DeleteStaffDialog';
import { MessageCircleIcon, Pencil, Trash2 } from 'lucide-react';
import type { Staff } from '@/hooks/use-staff';
import { fmtDate as formatDate } from '@/lib/dates';
import { StaffName } from '@/components/StaffName';

export default function StaffPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const deleteStaff = useDeleteStaff();
  const { data: meStaff } = useCurrentStaff();
  const startChat = useCreateConversation();

  // Opens (or starts) my direct chat with this person.
  const messageMember = (memberId: number) =>
    startChat.mutate(
      { memberStaffIds: [memberId] },
      {
        onSuccess: ({ conversation }) => openConversation(conversation.id),
        onError: (e) => toast.error(e.message),
      },
    );
  const { data: me } = useCurrentUser();
  const isOwner = me?.role === 'owner';

  // Set document title effect
  useEffect(() => {
    document.title = 'Staff | Santiago Taxes CRM';
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPageIndex(0); // Reset to first page on search
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    data: response,
    isLoading,
    error,
    refetch,
  } = useStaff({
    search: debouncedSearch || undefined,
    pageSize,
    pageIndex,
  });

  const staffMembers = response?.data || [];
  const meta = response?.meta;

  const handleCreateSuccess = () => {
    refetch();
  };

  const handleEditClick = (staff: Staff) => {
    setSelectedStaff(staff);
    setIsEditDialogOpen(true);
  };

  const handleDeleteClick = (staff: Staff) => {
    setSelectedStaff(staff);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedStaff) return;

    try {
      await deleteStaff.mutateAsync(selectedStaff.id);
      setIsDeleteDialogOpen(false);
      setSelectedStaff(null);
      refetch();
    } catch (error) {
      console.error('Error deleting staff member:', error);
    }
  };

  const handleUpdateSuccess = () => {
    refetch();
  };

  const staffActions = (member: (typeof staffMembers)[number]) => (
    <div className='flex gap-2'>
      {member.id !== meStaff?.id &&
        member.userId &&
        member.status?.toLowerCase() === 'active' && (
          <Button
            variant='outline'
            size='sm'
            className='h-8'
            disabled={startChat.isPending}
            onClick={(e) => {
              e.stopPropagation();
              messageMember(member.id);
            }}
          >
            <MessageCircleIcon className='mr-1 h-4 w-4' />
            Message
          </Button>
        )}
      <Button
        variant='outline'
        size='sm'
        onClick={(e) => {
          e.stopPropagation();
          handleEditClick(member);
        }}
        className='h-8'
      >
        <Pencil className='w-4 h-4 mr-1' />
        Edit
      </Button>
      {isOwner && member.userId && (
        <Button
          variant='outline'
          size='sm'
          className='h-8'
          title='Remove their authenticator; they set up a new one at next sign-in'
          onClick={async (e) => {
            e.stopPropagation();
            if (
              !confirm(
                `Reset two-step login for ${member.firstName} ${member.lastName}? They'll set up a new authenticator at their next sign-in.`,
              )
            )
              return;
            const res = await fetch(`/api/staff/${member.id}/reset-2fa`, {
              method: 'POST',
            });
            const body = await res.json().catch(() => ({}));
            alert(
              res.ok
                ? 'Two-step login reset.'
                : body.message || body.error || 'Reset failed.',
            );
          }}
        >
          <ShieldOffIcon className='mr-1 h-4 w-4' />
          Reset 2FA
        </Button>
      )}
      <Button
        variant='outline'
        size='sm'
        onClick={(e) => {
          e.stopPropagation();
          handleDeleteClick(member);
        }}
        className='h-8 text-red-600 hover:text-red-700 hover:bg-red-50'
      >
        <Trash2 className='w-4 h-4 mr-1' />
        Delete
      </Button>
    </div>
  );

  const getStatusBadge = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'active') {
      return (
        <Badge variant='default' className='bg-green-100 text-green-800'>
          Active
        </Badge>
      );
    }
    return (
      <Badge variant='secondary' className='bg-gray-100 text-gray-800'>
        {status.charAt(0).toUpperCase() + statusLower.slice(1)}
      </Badge>
    );
  };

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex items-center justify-between'>
        <h1 className='text-2xl font-semibold tracking-tight'>Staff Members</h1>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <PlusIcon className='w-4 h-4' />
          <span>New Staff Member</span>
        </Button>
      </div>

      <InputGroup className='py-6 bg-white'>
        <InputGroupInput
          placeholder='Search by name, title, or ID...'
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
      </InputGroup>

      {isLoading && (
        <div className='flex items-center justify-center py-12'>
          <Loader2 className='w-6 h-6 animate-spin text-purple' />
          <span className='ml-3 text-[15px] text-neutral-600'>
            Loading staff members...
          </span>
        </div>
      )}

      {error && (
        <div className='bg-red-50 border border-red-200 rounded-lg p-4'>
          <p className='text-red-800'>
            Failed to load staff members. Please try again later.
          </p>
        </div>
      )}

      {!isLoading && !error && (!staffMembers || staffMembers.length === 0) && (
        <div className='bg-white border rounded-lg p-12 text-center'>
          <UsersIcon
            className='w-8 h-8 text-neutral-400 mx-auto mb-4'
            strokeWidth={1.8}
          />
          <h3 className='text-[15px] text-neutral-500 mb-2'>
            {searchQuery
              ? `No staff members found for "${searchQuery}"`
              : 'No staff members yet'}
          </h3>
          {!searchQuery && (
            <Button
              className='mt-4'
              onClick={() => setIsCreateDialogOpen(true)}
            >
              <PlusIcon className='w-4 h-4' />
              <span>Add Staff Member</span>
            </Button>
          )}
        </div>
      )}

      {!isLoading && !error && staffMembers && staffMembers.length > 0 && (
        <div className='bg-white border rounded-lg overflow-hidden'>
          <MobileList>
            {staffMembers.map((member) => (
              <MobileListItem
                key={member.id}
                title={`${member.firstName} ${member.lastName}`}
                aside={getStatusBadge(member.status)}
                meta={[
                  member.role &&
                    member.role.charAt(0).toUpperCase() + member.role.slice(1),
                  member.email,
                ]}
                actions={staffActions(member)}
              />
            ))}
          </MobileList>
          <div className='hidden md:block'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='px-4'>Name</TableHead>
                  <TableHead className='px-4'>Role</TableHead>
                  <TableHead className='px-4'>Email</TableHead>
                  <TableHead className='px-4'>Status</TableHead>
                  <TableHead className='px-4'>Created</TableHead>
                  <TableHead className='hidden px-4 2xl:table-cell'>
                    Created By
                  </TableHead>
                  <TableHead className='px-4'>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffMembers.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className='font-medium px-4 py-3'>
                      <div className='flex items-center gap-3'>
                        <span>
                          {member.firstName} {member.lastName}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      {member.role ? (
                        <Badge
                          variant='secondary'
                          className={
                            member.role === 'owner'
                              ? 'bg-brand-soft text-brand'
                              : 'bg-gray-100 text-gray-800'
                          }
                        >
                          {member.role.charAt(0).toUpperCase() +
                            member.role.slice(1)}
                        </Badge>
                      ) : (
                        <span className='text-neutral-400'>—</span>
                      )}
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      {member.email || (
                        <span className='text-neutral-400'>—</span>
                      )}
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      {getStatusBadge(member.status)}
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      {formatDate(member.createdAt)}
                    </TableCell>
                    <TableCell className='hidden px-4 py-3 text-neutral-600 2xl:table-cell'>
                      <StaffName id={member.createdBy} />
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      {staffActions(member)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className='flex items-center justify-between p-5 border-t'>
            <div className='flex items-center gap-4'>
              <p className='text-sm text-neutral-600'>
                {Math.min((pageIndex + 1) * pageSize, meta?.total || 0)} of{' '}
                {meta?.total || 0} staff member{meta?.total !== 1 ? 's' : ''}
              </p>
              {meta && meta.totalPages > 1 && (
                <div className='flex items-center gap-2'>
                  <span className='text-sm text-neutral-600'>
                    Rows per page:
                  </span>
                  <Select
                    value={pageSize.toString()}
                    onValueChange={(value) => {
                      setPageSize(Number(value));
                      setPageIndex(0);
                    }}
                  >
                    <SelectTrigger size='sm'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='10'>10</SelectItem>
                      <SelectItem value='25'>25</SelectItem>
                      <SelectItem value='50'>50</SelectItem>
                      <SelectItem value='100'>100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {meta && meta.totalPages > 1 && (
              <div className='flex items-center gap-5'>
                <span className='text-sm text-neutral-600'>
                  Page {pageIndex + 1} of {meta.totalPages}
                </span>
                <div className='flex gap-2'>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => setPageIndex(0)}
                    disabled={pageIndex === 0}
                    className='h-8 w-8 p-0'
                  >
                    <span className='sr-only'>First page</span>
                    <ChevronLeft className='h-4 w-4' />
                    <ChevronLeft className='h-4 w-4 -ml-3' />
                  </Button>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => setPageIndex(pageIndex - 1)}
                    disabled={pageIndex === 0}
                    className='h-8 w-8 p-0'
                  >
                    <span className='sr-only'>Previous page</span>
                    <ChevronLeft className='h-4 w-4' />
                  </Button>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => setPageIndex(pageIndex + 1)}
                    disabled={pageIndex >= meta.totalPages - 1}
                    className='h-8 w-8 p-0'
                  >
                    <span className='sr-only'>Next page</span>
                    <ChevronRight className='h-4 w-4' />
                  </Button>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => setPageIndex(meta.totalPages - 1)}
                    disabled={pageIndex >= meta.totalPages - 1}
                    className='h-8 w-8 p-0'
                  >
                    <span className='sr-only'>Last page</span>
                    <ChevronRight className='h-4 w-4' />
                    <ChevronRight className='h-4 w-4 -ml-3' />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <CreateStaffDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onCreateSuccess={handleCreateSuccess}
      />
      <EditStaffDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        staffMember={selectedStaff}
        onUpdateSuccess={handleUpdateSuccess}
      />
      <DeleteStaffDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        staffName={
          selectedStaff
            ? `${selectedStaff.firstName} ${selectedStaff.lastName}`
            : ''
        }
        onConfirm={handleDeleteConfirm}
        isDeleting={deleteStaff.isPending}
      />
    </div>
  );
}
