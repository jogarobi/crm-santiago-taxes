'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { Input } from './ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Loader2, SearchIcon, UserIcon, Building2Icon } from 'lucide-react';
import { useCreateTask } from '@/hooks/use-tasks';
import { useServices } from '@/hooks/use-services';
import { useServiceStages } from '@/hooks/use-service-stages';
import { Segmented } from '@/components/ui/segmented';
import { useStaff } from '@/hooks/use-staff';
import { useAccounts } from '@/hooks/use-accounts';
import { useAllBusinesses } from '@/hooks/use-businesses';
import { useSessionUser } from '@/lib/use-session-user';
import type { Account } from '@/lib/types/account';
import type { Business } from '@/lib/types/business';
import type { RecurrenceFreq } from '@/lib/types/task';

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId?: number;
  businessId?: number;
  /** Preselects a service: the item starts at that service's first stage. */
  defaultServiceId?: number;
  /** Creates a sub-item of this work item. */
  parentTaskId?: number;
}

const NO_SERVICE = 'none';

type LinkType = 'none' | 'client' | 'business';

export function CreateTaskDialog({
  open,
  onOpenChange,
  accountId: propAccountId,
  businessId: propBusinessId,
  defaultServiceId,
  parentTaskId,
}: CreateTaskDialogProps) {
  const createTask = useCreateTask();
  const session = useSessionUser();
  const { data: staffResponse, isLoading: isLoadingStaff } = useStaff({
    pageSize: 100,
  });

  const [content, setContent] = useState('');
  const [details, setDetails] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [repeat, setRepeat] = useState<'none' | RecurrenceFreq>('none');
  const [assignedTo, setAssignedTo] = useState('');
  // null until the person picks: falls back to the preselected service.
  const [pickedService, setServiceId] = useState<string | null>(null);
  const serviceId =
    pickedService ?? (defaultServiceId ? String(defaultServiceId) : NO_SERVICE);
  const { data: servicesData } = useServices({ isActive: true, limit: 100 });
  const [linkOnly, setLinkOnly] = useState(false);
  const hasService = serviceId !== NO_SERVICE && !parentTaskId;
  const { data: serviceStages, isLoading: stagesLoading } = useServiceStages(
    hasService ? Number(serviceId) : null,
  );
  const hasStages = (serviceStages?.length ?? 0) > 0;
  // Follow the service's stages, or only link it and keep general statuses.
  const staged = hasService && hasStages && !linkOnly;
  const services = servicesData?.services ?? [];
  const [error, setError] = useState<string | null>(null);

  // Link type selection
  const [linkType, setLinkType] = useState<LinkType>('none');
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(
    null,
  );

  // Search state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);

  // Check if we're in context mode (props provided)
  const isContextMode = !!propAccountId || !!propBusinessId;

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPageSize(10);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch accounts for search
  const { data: accountsData, isLoading: isLoadingAccounts } = useAccounts(
    linkType === 'client' && debouncedSearch && !isContextMode
      ? { search: debouncedSearch, pageSize }
      : undefined,
  );

  // Fetch businesses for search
  const { data: businessesData, isLoading: isLoadingBusinesses } =
    useAllBusinesses(
      linkType === 'business' && debouncedSearch && !isContextMode
        ? { search: debouncedSearch, pageSize }
        : undefined,
    );

  const staffMembers = staffResponse?.data || [];
  const accounts = accountsData?.data || [];
  const businesses = businessesData?.data || [];
  const accountsTotal = accountsData?.meta?.total || 0;
  const businessesTotal = businessesData?.meta?.total || 0;
  const hasMoreAccounts = accounts.length < accountsTotal;
  const hasMoreBusinesses = businesses.length < businessesTotal;

  const handleSelectAccount = (account: Account) => {
    setSelectedAccount(account);
    setSearchInput('');
  };

  const handleSelectBusiness = (business: Business) => {
    setSelectedBusiness(business);
    setSearchInput('');
  };

  const handleClearSelection = () => {
    setSelectedAccount(null);
    setSelectedBusiness(null);
    setSearchInput('');
  };

  const handleLoadMore = () => {
    setPageSize((prev) => prev + 10);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!content.trim() && !hasService) {
      setError('Please enter a title');
      return;
    }

    if (!session?.user?.id) {
      setError('You must be logged in to create a task');
      return;
    }

    // Determine the final accountId and businessId
    // Rule: Tasks can be linked to EITHER accountId OR businessId OR neither, NOT both
    let finalAccountId: number | undefined;
    let finalBusinessId: number | undefined;

    if (isContextMode) {
      // Use props if provided (from detail pages)
      // If businessId is provided, only use businessId (not both)
      if (propBusinessId) {
        finalBusinessId = propBusinessId;
      } else if (propAccountId) {
        finalAccountId = propAccountId;
      }
    } else {
      // Use selected values from search
      if (linkType === 'client' && selectedAccount) {
        finalAccountId = selectedAccount.id;
      } else if (linkType === 'business' && selectedBusiness) {
        finalBusinessId = selectedBusiness.id;
        // Do NOT include accountId when businessId is selected
      }
    }

    try {
      await createTask.mutateAsync({
        title: content.trim(),
        details: details.trim() || null,
        dueAt: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null,
        recurrence:
          repeat === 'none' || staged
            ? null
            : { freq: repeat, interval: 1 },
        serviceId: hasService ? Number(serviceId) : undefined,
        useStages: hasService ? staged : undefined,
        parentTaskId,
        status: 'todo',
        assignedTo: assignedTo.trim() || undefined,
        accountId: finalAccountId,
        businessId: finalBusinessId,
      });

      onOpenChange(false);
      setContent('');
      setDetails('');
      setDueDate('');
      setRepeat('none');
      setAssignedTo('');
      setServiceId(null);
      setLinkOnly(false);
      setLinkType('none');
      setSelectedAccount(null);
      setSelectedBusiness(null);
      setSearchInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  const handleDialogOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setContent('');
      setAssignedTo('');
      setServiceId(null);
      setLinkOnly(false);
      setError(null);
      setLinkType('none');
      setSelectedAccount(null);
      setSelectedBusiness(null);
      setSearchInput('');
    }
    onOpenChange(newOpen);
  };

  const renderSearchResults = () => {
    if (linkType === 'client') {
      return (
        <div className='flex flex-col gap-1 max-h-[300px] overflow-y-auto min-h-[100px]'>
          {isLoadingAccounts && accounts.length === 0 ? (
            <div className='flex items-center justify-center py-8'>
              <Loader2 className='w-5 h-5 animate-spin text-neutral-400' />
            </div>
          ) : accounts.length === 0 ? (
            <div className='text-center py-8 text-neutral-500 text-sm'>
              {debouncedSearch ? 'No clients found' : 'Start typing to search'}
            </div>
          ) : (
            <>
              {accounts.map((account) => (
                <div
                  key={account.id}
                  className='flex items-center justify-between p-3 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer group'
                  onClick={() => handleSelectAccount(account)}
                >
                  <div className='flex items-center gap-3'>
                    <div className='w-8 h-8 rounded-full bg-purple/10 flex items-center justify-center text-purple text-xs font-semibold'>
                      {account.firstName[0]}
                      {account.lastName[0]}
                    </div>
                    <div>
                      <p className='font-medium text-sm text-neutral-900'>
                        {account.firstName} {account.lastName}
                      </p>
                      <p className='text-xs text-neutral-500'>
                        SSN: {account.ssnLastFour || 'N/A'}
                      </p>
                    </div>
                  </div>
                  <Button
                    size='sm'
                    variant='ghost'
                    className='opacity-0 group-hover:opacity-100 h-8'
                    type='button'
                  >
                    Select
                  </Button>
                </div>
              ))}

              {hasMoreAccounts && (
                <Button
                  variant='ghost'
                  className='mt-2 w-full text-xs'
                  onClick={handleLoadMore}
                  disabled={isLoadingAccounts}
                  type='button'
                >
                  {isLoadingAccounts ? (
                    <Loader2 className='w-3 h-3 animate-spin mr-2' />
                  ) : null}
                  Load more
                </Button>
              )}
            </>
          )}
        </div>
      );
    } else if (linkType === 'business') {
      return (
        <div className='flex flex-col gap-1 max-h-[300px] overflow-y-auto min-h-[100px]'>
          {isLoadingBusinesses && businesses.length === 0 ? (
            <div className='flex items-center justify-center py-8'>
              <Loader2 className='w-5 h-5 animate-spin text-neutral-400' />
            </div>
          ) : businesses.length === 0 ? (
            <div className='text-center py-8 text-neutral-500 text-sm'>
              {debouncedSearch
                ? 'No businesses found'
                : 'Start typing to search'}
            </div>
          ) : (
            <>
              {businesses.map((business) => (
                <div
                  key={business.id}
                  className='flex items-center justify-between p-3 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer group'
                  onClick={() => handleSelectBusiness(business)}
                >
                  <div className='flex items-center gap-3'>
                    <div className='w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700'>
                      <Building2Icon size={16} />
                    </div>
                    <div>
                      <p className='font-medium text-sm text-neutral-900'>
                        {business.registeredName}
                      </p>
                      <p className='text-xs text-neutral-500'>
                        {business.entity?.name || 'Business'} • Owner:{' '}
                        {business.account
                          ? `${business.account.firstName} ${business.account.lastName}`
                          : 'N/A'}
                      </p>
                    </div>
                  </div>
                  <Button
                    size='sm'
                    variant='ghost'
                    className='opacity-0 group-hover:opacity-100 h-8'
                    type='button'
                  >
                    Select
                  </Button>
                </div>
              ))}

              {hasMoreBusinesses && (
                <Button
                  variant='ghost'
                  className='mt-2 w-full text-xs'
                  onClick={handleLoadMore}
                  disabled={isLoadingBusinesses}
                  type='button'
                >
                  {isLoadingBusinesses ? (
                    <Loader2 className='w-3 h-3 animate-spin mr-2' />
                  ) : null}
                  Load more
                </Button>
              )}
            </>
          )}
        </div>
      );
    }
    return null;
  };

  const showLinkTypeSelection =
    !isContextMode &&
    linkType !== 'none' &&
    !selectedAccount &&
    !selectedBusiness;

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className='max-w-xl'>
        <DialogHeader>
          <DialogTitle className='text-xl'>
            {showLinkTypeSelection
              ? linkType === 'client'
                ? 'Select Client for Task'
                : 'Select Business for Task'
              : parentTaskId
                ? 'Add sub-item'
                : 'New work item'}
          </DialogTitle>
        </DialogHeader>

        <div className='flex flex-col gap-10 mt-2'>
          {error && (
            <div className='bg-red-50 border border-red-200 rounded-lg p-3'>
              <p className='text-red-800 text-sm'>{error}</p>
            </div>
          )}

          {showLinkTypeSelection ? (
            <>
              <div className='relative'>
                <SearchIcon className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400' />
                <Input
                  placeholder={
                    linkType === 'client'
                      ? 'Search client by name...'
                      : 'Search business by name...'
                  }
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className='pl-9'
                  autoFocus
                />
              </div>
              {renderSearchResults()}
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  setLinkType('none');
                  setSearchInput('');
                }}
                className='w-full'
              >
                Back
              </Button>
            </>
          ) : (
            <form onSubmit={handleSubmit} className='flex flex-col gap-6'>
              {!isContextMode && (
                <>
                  <div className='flex flex-col gap-3'>
                    <Label htmlFor='linkType'>Link to (Optional)</Label>
                    <Select
                      value={linkType}
                      onValueChange={(value: LinkType) => {
                        setLinkType(value);
                        setSelectedAccount(null);
                        setSelectedBusiness(null);
                      }}
                    >
                      <SelectTrigger id='linkType' className='w-full'>
                        <SelectValue placeholder='Select link type...' />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='none'>
                          None (General Task)
                        </SelectItem>
                        <SelectItem value='client'>Client Account</SelectItem>
                        <SelectItem value='business'>Business</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedAccount && (
                    <div className='flex items-center justify-between p-3 bg-neutral-50 border rounded-lg'>
                      <div className='flex items-center gap-3'>
                        <div className='w-8 h-8 rounded-full bg-purple flex items-center justify-center text-white text-xs font-semibold'>
                          {selectedAccount.firstName[0]}
                          {selectedAccount.lastName[0]}
                        </div>
                        <div>
                          <p className='font-medium text-sm text-neutral-900'>
                            {selectedAccount.firstName}{' '}
                            {selectedAccount.lastName}
                          </p>
                          <div className='flex items-center gap-2 text-xs text-neutral-500'>
                            <UserIcon size={12} />
                            <span>Client</span>
                          </div>
                        </div>
                      </div>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        className='h-8 text-neutral-500 hover:text-neutral-700'
                        onClick={handleClearSelection}
                      >
                        Change
                      </Button>
                    </div>
                  )}

                  {selectedBusiness && (
                    <div className='flex items-center justify-between p-3 bg-neutral-50 border rounded-lg'>
                      <div className='flex items-center gap-3'>
                        <div className='w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700'>
                          <Building2Icon size={16} />
                        </div>
                        <div>
                          <p className='font-medium text-sm text-neutral-900'>
                            {selectedBusiness.registeredName}
                          </p>
                          <div className='flex items-center gap-2 text-xs text-neutral-500'>
                            <Building2Icon size={12} />
                            <span>Business</span>
                          </div>
                        </div>
                      </div>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        className='h-8 text-neutral-500 hover:text-neutral-700'
                        onClick={handleClearSelection}
                      >
                        Change
                      </Button>
                    </div>
                  )}
                </>
              )}

              {!parentTaskId && (
                <div className='flex flex-col gap-3'>
                  <Label htmlFor='service'>Service (optional)</Label>
                  <Select value={serviceId} onValueChange={setServiceId}>
                    <SelectTrigger id='service' className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_SERVICE}>
                        None: a general to-do
                      </SelectItem>
                      {services.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {hasService &&
                    (stagesLoading ? (
                      <Loader2 className='size-4 animate-spin text-purple' />
                    ) : hasStages ? (
                      <div className='flex flex-col gap-2'>
                        <Segmented
                          label='How to use the service'
                          value={linkOnly ? 'link' : 'stages'}
                          onChange={(v) => setLinkOnly(v === 'link')}
                          options={[
                            { value: 'stages', label: 'Follow its stages' },
                            { value: 'link', label: 'Just link it' },
                          ]}
                        />
                        <p className='text-xs text-neutral-500'>
                          {linkOnly
                            ? 'Tagged with the service, tracked as To do / In progress / Done. You can start its stages later.'
                            : `Starts at ${serviceStages?.[0]?.name ?? 'the first stage'} and adds the stage's sub-items.`}
                        </p>
                      </div>
                    ) : (
                      <p className='text-xs text-neutral-500'>
                        This service has no stages, so the item is tagged with
                        it and tracked as To do / In progress / Done.
                      </p>
                    ))}
                </div>
              )}

              <div className='flex flex-col gap-3'>
                <Label htmlFor='content'>
                  Title
                  {serviceId !== NO_SERVICE && !parentTaskId && ' (optional)'}
                </Label>
                <Input
                  id='content'
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required={serviceId === NO_SERVICE || !!parentTaskId}
                  maxLength={200}
                  placeholder='e.g. Request W-2s from client'
                  autoFocus={isContextMode}
                />
              </div>

              <div className='flex flex-col gap-3'>
                <Label htmlFor='details'>Details (optional)</Label>
                <Textarea
                  id='details'
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder='Anything the assignee should know...'
                  className='min-h-20'
                />
              </div>

              <div className='grid grid-cols-2 gap-3'>
                <div className='flex flex-col gap-3'>
                  <Label htmlFor='dueDate'>Due date (optional)</Label>
                  <Input
                    id='dueDate'
                    type='date'
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
                <div className='flex flex-col gap-3'>
                  <Label htmlFor='repeat'>Repeat</Label>
                  <Select
                    value={repeat}
                    onValueChange={(v) =>
                      setRepeat(v as 'none' | RecurrenceFreq)
                    }
                  >
                    <SelectTrigger id='repeat' className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='none'>Does not repeat</SelectItem>
                      <SelectItem value='daily'>Every day</SelectItem>
                      <SelectItem value='weekly'>Every week</SelectItem>
                      <SelectItem value='monthly'>Every month</SelectItem>
                      <SelectItem value='yearly'>Every year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className='flex flex-col gap-3'>
                <Label htmlFor='assignedTo'>Assign to (default: you)</Label>
                <Select value={assignedTo} onValueChange={setAssignedTo}>
                  <SelectTrigger id='assignedTo' className='w-full'>
                    <SelectValue placeholder='Select a staff member...' />
                  </SelectTrigger>
                  <SelectContent>
                    {isLoadingStaff ? (
                      <div className='flex items-center justify-center py-4'>
                        <Loader2 className='h-4 w-4 animate-spin text-neutral-400' />
                      </div>
                    ) : staffMembers.length === 0 ? (
                      <div className='text-center py-4 text-sm text-neutral-500'>
                        No staff members found
                      </div>
                    ) : (
                      staffMembers.map((staff) => (
                        <SelectItem key={staff.id} value={staff.id.toString()}>
                          {staff.firstName} {staff.lastName}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className='flex gap-3 justify-end mt-2'>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => onOpenChange(false)}
                  disabled={createTask.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type='submit'
                  className='cursor-pointer'
                  disabled={createTask.isPending}
                >
                  {createTask.isPending ? (
                    <>
                      <Loader2 className='w-4 h-4 animate-spin mr-2' />
                      Creating...
                    </>
                  ) : (
                    'Create Task'
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
