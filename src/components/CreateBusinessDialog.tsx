'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { DateInput } from './ui/date-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Loader2 } from 'lucide-react';
import { useCreateBusiness } from '@/hooks/use-businesses';
import { useBusinessEntities } from '@/hooks/use-business-entities';

interface CreateBusinessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: number;
  onSuccess?: (businessId: number) => void;
  /** Pre-fills the name, e.g. from a Square customer's company name. */
  defaultName?: string;
}

export function CreateBusinessDialog({
  open,
  onOpenChange,
  accountId,
  onSuccess,
  defaultName,
}: CreateBusinessDialogProps) {
  const createBusiness = useCreateBusiness();
  const { data: businessEntities, isLoading: entitiesLoading } =
    useBusinessEntities();
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    registeredName: defaultName ?? '',
    entityId: '',
    ein: '',
    address: '',
  });

  const [establishedDate, setEstablishedDate] = useState<Date | undefined>(
    undefined,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.registeredName) {
      setError('Please enter a business name');
      return;
    }

    try {
      // Strip hyphens from EIN before submitting
      const cleanedEin = formData.ein
        ? formData.ein.replace(/-/g, '')
        : undefined;

      const newBusiness = await createBusiness.mutateAsync({
        accountId,
        data: {
          registeredName: formData.registeredName,
          establishedDate: establishedDate
            ? establishedDate.toISOString().split('T')[0]
            : undefined,
          ein: cleanedEin,
          address: formData.address || undefined,
          entityId: formData.entityId ? parseInt(formData.entityId) : undefined,
        },
      });

      if (onSuccess && newBusiness?.id) {
        onSuccess(newBusiness.id);
      }

      onOpenChange(false);
      setFormData({
        registeredName: '',
        entityId: '',
        ein: '',
        address: '',
      });
      setEstablishedDate(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleDialogOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setFormData({
        registeredName: '',
        entityId: '',
        ein: '',
        address: '',
      });
      setEstablishedDate(undefined);
      setError(null);
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className='max-w-2xl'>
        <DialogHeader>
          <DialogTitle className='text-xl'>Create New Business</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className='flex flex-col gap-6 mt-4'>
          {error && (
            <div className='bg-red-50 border border-red-200 rounded-lg p-3'>
              <p className='text-red-800 text-sm'>{error}</p>
            </div>
          )}

          <div className='flex flex-col gap-2'>
            <Label
              htmlFor='registeredName'
              className='text-sm font-medium text-neutral-700'
            >
              Business Name <span className='text-red-500'>*</span>
            </Label>
            <Input
              id='registeredName'
              value={formData.registeredName}
              className='p-2'
              onChange={(e) => handleChange('registeredName', e.target.value)}
              required
              placeholder='Enter business name'
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Label
              htmlFor='entityId'
              className='text-sm font-medium text-neutral-700'
            >
              Entity Type
            </Label>
            <Select
              value={formData.entityId}
              onValueChange={(value) => handleChange('entityId', value)}
              disabled={entitiesLoading}
            >
              <SelectTrigger id='entityId' className='w-full'>
                <SelectValue
                  placeholder={
                    entitiesLoading
                      ? 'Loading entity types...'
                      : 'Select entity type'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {businessEntities?.map((entity) => (
                  <SelectItem key={entity.id} value={entity.id.toString()}>
                    {entity.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className='flex flex-col gap-2'>
            <Label
              htmlFor='establishedDate'
              className='text-sm font-medium text-neutral-700'
            >
              Established Date
            </Label>
            <DateInput
              id='establishedDate'
              value={establishedDate}
              onChange={setEstablishedDate}
              startMonth={new Date(1900, 0)}
              disabled={{ after: new Date() }}
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Label
              htmlFor='ein'
              className='text-sm font-medium text-neutral-700'
            >
              EIN (Employer Identification Number)
            </Label>
            <Input
              id='ein'
              value={formData.ein}
              className='p-2'
              onChange={(e) => handleChange('ein', e.target.value)}
              placeholder='XXXXXXXXX (no hyphens)'
              maxLength={10}
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Label
              htmlFor='address'
              className='text-sm font-medium text-neutral-700'
            >
              Business Address
            </Label>
            <Input
              id='address'
              value={formData.address}
              className='p-2'
              onChange={(e) => handleChange('address', e.target.value)}
              placeholder='Enter business address'
            />
          </div>

          <div className='flex gap-3 justify-end mt-4 pt-4 border-t'>
            <Button
              type='button'
              variant='outline'
              onClick={() => onOpenChange(false)}
              disabled={createBusiness.isPending}
            >
              Cancel
            </Button>
            <Button
              type='submit'
              className='cursor-pointer'
              disabled={createBusiness.isPending}
            >
              {createBusiness.isPending ? (
                <>
                  <Loader2 className='w-4 h-4 animate-spin mr-2' />
                  Creating...
                </>
              ) : (
                'Create Business'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
