'use client';

import { useState, useEffect } from 'react';
import { usePermissions } from '@/hooks/use-permissions';
import { ServiceStagesEditor } from '@/components/services/ServiceStagesEditor';
import { ServiceBadge } from '@/components/ServiceBadge';
import { useServices } from '@/hooks/use-services';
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
  PackageIcon,
  Search,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from '@/components/ui/input-group';
import { Badge } from '@/components/ui/badge';
import { CreateServiceDialog } from '@/components/CreateServiceDialog';
import { EditServiceDialog } from '@/components/EditServiceDialog';
import { DeleteServiceDialog } from '@/components/DeleteServiceDialog';
import type { Service } from '@/lib/types/service';
import { fmtDate as formatDate } from '@/lib/dates';
import { StaffName } from '@/components/StaffName';

export default function ServicesPage() {
  const { can } = usePermissions();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<Service | null>(null);

  useEffect(() => {
    document.title = 'Services | Santiago Taxes CRM';
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    data: response,
    isLoading,
    error,
    refetch,
  } = useServices({
    search: debouncedSearch || undefined,
  });

  const services = response?.services ?? [];
  const canCreate = can('service', 'create');
  const canUpdate = can('service', 'update');
  const canDelete = can('service', 'delete');
  const showActions = canUpdate || canDelete;

  const handleEditClick = (service: Service) => {
    setSelectedService(service);
    setIsEditDialogOpen(true);
  };

  const handleDeleteClick = (service: Service) => {
    setSelectedService(service);
    setIsDeleteDialogOpen(true);
  };

  const getStatusBadge = (isActive: boolean) => {
    if (isActive) {
      return (
        <Badge variant='default' className='bg-green-100 text-green-800'>
          Active
        </Badge>
      );
    }
    return (
      <Badge variant='secondary' className='bg-gray-100 text-gray-800'>
        Inactive
      </Badge>
    );
  };

  const serviceActions = (service: (typeof services)[number]) => (
    <div className='flex items-center gap-2'>
      {canUpdate && (
        <>
          <ServiceStagesEditor service={service} />
          <Button
            variant='ghost'
            size='icon-sm'
            onClick={() => handleEditClick(service)}
            aria-label={`Edit ${service.name}`}
          >
            <Pencil />
          </Button>
        </>
      )}
      {canDelete && (
        <Button
          variant='ghost'
          size='icon-sm'
          onClick={() => handleDeleteClick(service)}
          aria-label={`Delete ${service.name}`}
          className='text-destructive hover:text-destructive'
        >
          <Trash2 />
        </Button>
      )}
    </div>
  );

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-2xl font-semibold tracking-tight'>Services</h1>
        {canCreate && (
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <PlusIcon />
            New service
          </Button>
        )}
      </div>

      <InputGroup className='h-10 bg-background sm:max-w-sm'>
        <InputGroupInput
          aria-label='Search services'
          placeholder='Search services…'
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
            Loading services...
          </span>
        </div>
      )}

      {error && (
        <div className='bg-red-50 border border-red-200 rounded-lg p-4'>
          <p className='text-red-800'>
            Failed to load services. Please try again later.
          </p>
        </div>
      )}

      {!isLoading && !error && services.length === 0 && (
        <div className='bg-white border rounded-lg p-12 text-center'>
          <PackageIcon
            className='w-8 h-8 text-neutral-400 mx-auto mb-4'
            strokeWidth={1.8}
          />
          <h3 className='text-[15px] text-neutral-500 mb-2'>
            {searchQuery
              ? `No services found for "${searchQuery}"`
              : 'No services yet'}
          </h3>
          {!searchQuery && canCreate && (
            <Button
              className='mt-4'
              onClick={() => setIsCreateDialogOpen(true)}
            >
              <PlusIcon className='w-4 h-4' />
              <span>Add service</span>
            </Button>
          )}
        </div>
      )}

      {!isLoading && !error && services.length > 0 && (
        <div className='bg-white border rounded-lg overflow-hidden'>
          <MobileList>
            {services.map((service) => (
              <MobileListItem
                key={service.id}
                title={<ServiceBadge name={service.name} variant='dot' />}
                aside={getStatusBadge(service.isActive)}
                meta={[
                  `Added ${formatDate(service.createdAt)}`,
                  <StaffName key='by' id={service.createdBy} />,
                ]}
                actions={showActions && serviceActions(service)}
              />
            ))}
          </MobileList>
          <div className='hidden md:block'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='px-4'>Name</TableHead>
                  <TableHead className='px-4'>Status</TableHead>
                  <TableHead className='px-4'>Created</TableHead>
                  <TableHead className='px-4'>Created By</TableHead>
                  {showActions && (
                    <TableHead className='px-4'>Actions</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell className='font-medium px-4 py-3'>
                      <ServiceBadge name={service.name} variant='dot' />
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      {getStatusBadge(service.isActive)}
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      {formatDate(service.createdAt)}
                    </TableCell>
                    <TableCell className='px-4 py-3'>
                      <StaffName id={service.createdBy} />
                    </TableCell>
                    {showActions && (
                      <TableCell className='px-4 py-3'>
                        {serviceActions(service)}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <CreateServiceDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onSuccess={() => refetch()}
      />
      <EditServiceDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        service={selectedService}
        onSuccess={() => refetch()}
      />
      <DeleteServiceDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        service={selectedService}
        onSuccess={() => refetch()}
      />
    </div>
  );
}
