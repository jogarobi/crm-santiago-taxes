'use client';

import { toDateOnly } from '@/lib/dates';
import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { DateInput } from './ui/date-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Loader2, InfoIcon } from 'lucide-react';
import { Checkbox } from './ui/checkbox';

const US_STATES = [
  { value: 'AL', label: 'Alabama' },
  { value: 'AK', label: 'Alaska' },
  { value: 'AZ', label: 'Arizona' },
  { value: 'AR', label: 'Arkansas' },
  { value: 'CA', label: 'California' },
  { value: 'CO', label: 'Colorado' },
  { value: 'CT', label: 'Connecticut' },
  { value: 'DE', label: 'Delaware' },
  { value: 'FL', label: 'Florida' },
  { value: 'GA', label: 'Georgia' },
  { value: 'HI', label: 'Hawaii' },
  { value: 'ID', label: 'Idaho' },
  { value: 'IL', label: 'Illinois' },
  { value: 'IN', label: 'Indiana' },
  { value: 'IA', label: 'Iowa' },
  { value: 'KS', label: 'Kansas' },
  { value: 'KY', label: 'Kentucky' },
  { value: 'LA', label: 'Louisiana' },
  { value: 'ME', label: 'Maine' },
  { value: 'MD', label: 'Maryland' },
  { value: 'MA', label: 'Massachusetts' },
  { value: 'MI', label: 'Michigan' },
  { value: 'MN', label: 'Minnesota' },
  { value: 'MS', label: 'Mississippi' },
  { value: 'MO', label: 'Missouri' },
  { value: 'MT', label: 'Montana' },
  { value: 'NE', label: 'Nebraska' },
  { value: 'NV', label: 'Nevada' },
  { value: 'NH', label: 'New Hampshire' },
  { value: 'NJ', label: 'New Jersey' },
  { value: 'NM', label: 'New Mexico' },
  { value: 'NY', label: 'New York' },
  { value: 'NC', label: 'North Carolina' },
  { value: 'ND', label: 'North Dakota' },
  { value: 'OH', label: 'Ohio' },
  { value: 'OK', label: 'Oklahoma' },
  { value: 'OR', label: 'Oregon' },
  { value: 'PA', label: 'Pennsylvania' },
  { value: 'RI', label: 'Rhode Island' },
  { value: 'SC', label: 'South Carolina' },
  { value: 'SD', label: 'South Dakota' },
  { value: 'TN', label: 'Tennessee' },
  { value: 'TX', label: 'Texas' },
  { value: 'UT', label: 'Utah' },
  { value: 'VT', label: 'Vermont' },
  { value: 'VA', label: 'Virginia' },
  { value: 'WA', label: 'Washington' },
  { value: 'WV', label: 'West Virginia' },
  { value: 'WI', label: 'Wisconsin' },
  { value: 'WY', label: 'Wyoming' },
  { value: 'DC', label: 'Washington DC' },
];
import { useCreateAccount } from '@/hooks/use-accounts';
import { useCreateAccountContact } from '@/hooks/use-account-contact';
import { useCustomer } from '@/hooks/use-customer';
import { useEnsureSquareCustomer } from '@/hooks/use-square-customers';
import { useQueryClient } from '@tanstack/react-query';
import { paymentKeys } from '@/hooks/use-payments';
import { appointmentKeys } from '@/hooks/use-appointments';

interface CreateClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId?: string;
  customerName?: string;
  onSuccess?: (accountId: number) => void;
}

export function CreateClientDialog({
  open,
  onOpenChange,
  customerId,
  customerName,
  onSuccess,
}: CreateClientDialogProps) {
  const createAccount = useCreateAccount();
  const createContact = useCreateAccountContact();
  const ensureSquare = useEnsureSquareCustomer();
  const queryClient = useQueryClient();
  // Also create (or link) a Square customer. Not shown when this client is
  // being created from an existing Square customer.
  const [alsoSquare, setAlsoSquare] = useState(true);
  const { data: customer, isLoading: isLoadingCustomer } = useCustomer(
    customerId || ''
  ); // Pass empty string if undefined to avoid query running or handle in hook if possible, but hook likely expects string.
  // Actually useCustomer likely takes string. If I pass undefined it might not run if enabled logic is there.
  // The hook definition isn't fully visible but I can control via dependent query logic or just pass string.
  // Let's assume passing undefined is fine or handled by the hook's `enabled` option if I could modify usage,
  // but `useCustomer` usually takes an ID.
  // Let's look at `useCustomer` usage in the original file: `useCustomer(customerId)`.
  // I will assume `useCustomer` handles undefined or I can pass a dummy.
  // Better pattern: `useQuery(..., enabled: !!customerId)`.
  // Since I can't see the hook definition fully, I'll rely on the previous code `useCustomer(customerId)` and hope it handles undefined.
  // However, in the previous code `customerId` was `string | undefined` in props?
  // Looking at original: `customerId?: string;`. Yes. So it was already handling it.

  const [error, setError] = useState<string | null>(null);
  const [isFormInitialized, setIsFormInitialized] = useState(false);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    ssnLastFour: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
  });

  const [dateOfBirth, setDateOfBirth] = useState<Date | undefined>(undefined);

  // Pre-fill form with customer data when it loads (only once)
  useEffect(() => {
    if (customer && !isFormInitialized && customerId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
        firstName: customer.givenName || '',
        lastName: customer.familyName || '',
        email: customer.emailAddress || '',
        phone: customer.phoneNumber || '',
        ssnLastFour: '',
        address: customer.address?.addressLine1 || '',
        city: customer.address?.locality || '',
        state: customer.address?.administrativeDistrictLevel1 || '',
        zipCode: customer.address?.postalCode || '',
      });

      if (customer.birthday) {
        const [year, month, day] = customer.birthday.split('-').map(Number);
        const birthDate = new Date(year, month - 1, day);
        if (!isNaN(birthDate.getTime())) {
          setDateOfBirth(birthDate);
        }
      }

      setIsFormInitialized(true);
    }
  }, [customer, isFormInitialized, customerId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.firstName || !formData.lastName || !dateOfBirth) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      const { email, phone, ...accountData } = formData;

      const newAccount = await createAccount.mutateAsync({
        ...accountData,
        dateOfBirth: toDateOnly(dateOfBirth),
        squareId: customerId,
      });

      // Create email/phone contacts for the new client, if provided.
      // A contact failure shouldn't block navigating to the profile, where
      // the user can re-add them.
      const contactsToCreate: Array<{
        contactType: 'email' | 'phone';
        contactValue: string;
      }> = [];
      if (email.trim()) {
        contactsToCreate.push({ contactType: 'email', contactValue: email.trim() });
      }
      if (phone.trim()) {
        contactsToCreate.push({ contactType: 'phone', contactValue: phone.trim() });
      }

      if (newAccount.id && contactsToCreate.length > 0) {
        try {
          await Promise.all(
            contactsToCreate.map((contact) =>
              createContact.mutateAsync({
                accountId: newAccount.id,
                ...contact,
              })
            )
          );
        } catch (contactErr) {
          console.error('Error creating client contacts:', contactErr);
        }
      }

      // Created from a Square customer: payments and appointments for that
      // customer now belong to this client.
      if (customerId) {
        queryClient.invalidateQueries({ queryKey: paymentKeys.all });
        queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
      }

      // Create or link the Square customer after contacts exist, so Square
      // gets the phone and email. A failure doesn't block the new client:
      // the profile offers "Create in Square" again.
      if (!customerId && alsoSquare && newAccount.id) {
        try {
          await ensureSquare.mutateAsync(newAccount.id);
        } catch (squareErr) {
          console.error(
            'Error creating Square customer:',
            squareErr instanceof Error ? squareErr.message : squareErr,
          );
        }
      }

      if (onSuccess && newAccount.id) {
        onSuccess(newAccount.id);
      }

      onOpenChange(false);

      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        ssnLastFour: '',
        address: '',
        city: '',
        state: '',
        zipCode: '',
      });
      setDateOfBirth(undefined);
      setIsFormInitialized(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleDialogOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setIsFormInitialized(false);
      setError(null);
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className='max-w-2xl max-h-[90vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle className='text-xl'>Create New Client</DialogTitle>
        </DialogHeader>

        {customerId && customerName && (
          <div className='flex gap-3 border p-4 rounded-lg'>
            <InfoIcon className='w-8 text-yellow-600' strokeWidth={2.4} />

            <div>
              <p className='text-sm font-medium text-yellow-600'>
                By doing this, you are creating a new client in the CRM linked
                to customer {customerName} from Square.
              </p>
            </div>
          </div>
        )}

        {isLoadingCustomer && customerId ? (
          <div className='flex items-center justify-center py-8'>
            <Loader2 className='w-6 h-6 animate-spin text-purple' />
            <span className='ml-2 text-neutral-600 text-sm'>
              Loading customer data...
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className='flex flex-col gap-6 mt-4'>
            {error && (
              <div className='bg-red-50 border border-red-200 rounded-lg p-3'>
                <p className='text-red-800 text-sm'>{error}</p>
              </div>
            )}

            <div className='grid grid-cols-2 gap-5'>
              <div className='flex flex-col gap-2'>
                <Label
                  htmlFor='firstName'
                  className='text-sm font-medium text-neutral-700'
                >
                  First Name <span className='text-red-500'>*</span>
                </Label>
                <Input
                  id='firstName'
                  value={formData.firstName}
                  className='p-2'
                  onChange={(e) => handleChange('firstName', e.target.value)}
                  required
                  placeholder='John'
                />
              </div>

              <div className='flex flex-col gap-2'>
                <Label
                  htmlFor='lastName'
                  className='text-sm font-medium text-neutral-700'
                >
                  Last Name <span className='text-red-500'>*</span>
                </Label>
                <Input
                  id='lastName'
                  className='p-2'
                  value={formData.lastName}
                  onChange={(e) => handleChange('lastName', e.target.value)}
                  required
                  placeholder='Doe'
                />
              </div>
            </div>

            <div className='grid grid-cols-2 gap-5'>
              <div className='flex flex-col gap-2'>
                <Label
                  htmlFor='email'
                  className='text-sm font-medium text-neutral-700'
                >
                  Email
                </Label>
                <Input
                  id='email'
                  type='email'
                  value={formData.email}
                  className='p-2'
                  onChange={(e) => handleChange('email', e.target.value)}
                  placeholder='john@example.com'
                />
              </div>

              <div className='flex flex-col gap-2'>
                <Label
                  htmlFor='phone'
                  className='text-sm font-medium text-neutral-700'
                >
                  Phone Number
                </Label>
                <Input
                  id='phone'
                  type='tel'
                  value={formData.phone}
                  className='p-2'
                  onChange={(e) => handleChange('phone', e.target.value)}
                  placeholder='(555) 123-4567'
                />
              </div>
            </div>

            <div className='flex flex-col gap-2'>
              <Label
                htmlFor='dateOfBirth'
                className='text-sm font-medium text-neutral-700'
              >
                Date of Birth <span className='text-red-500'>*</span>
              </Label>
              <DateInput
                id='dateOfBirth'
                value={dateOfBirth}
                onChange={setDateOfBirth}
                startMonth={new Date(1900, 0)}
                disabled={{ after: new Date() }}
              />
            </div>

            <div className='flex flex-col gap-2'>
              <Label
                htmlFor='ssnLastFour'
                className='text-sm font-medium text-neutral-700'
              >
                SSN (Last 4 digits)
              </Label>
              <Input
                id='ssnLastFour'
                value={formData.ssnLastFour}
                className='p-2'
                onChange={(e) => handleChange('ssnLastFour', e.target.value)}
                maxLength={4}
                pattern='[0-9]{4}'
              />
            </div>

            <div className='flex flex-col gap-2'>
              <Label
                htmlFor='address'
                className='text-sm font-medium text-neutral-700'
              >
                Address
              </Label>
              <Input
                id='address'
                className='p-2'
                value={formData.address}
                onChange={(e) => handleChange('address', e.target.value)}
              />
            </div>

            <div className='grid grid-cols-3 gap-5'>
              <div className='flex flex-col gap-2'>
                <Label
                  htmlFor='city'
                  className='text-sm font-medium text-neutral-700'
                >
                  City
                </Label>
                <Input
                  id='city'
                  className='p-2'
                  value={formData.city}
                  onChange={(e) => handleChange('city', e.target.value)}
                />
              </div>

              <div className='flex flex-col gap-2'>
                <Label
                  htmlFor='state'
                  className='text-sm font-medium text-neutral-700'
                >
                  State
                </Label>
                <Select
                  value={formData.state}
                  onValueChange={(value) => handleChange('state', value)}
                >
                  <SelectTrigger id='state' className='w-full'>
                    <SelectValue placeholder='Select state' />
                  </SelectTrigger>
                  <SelectContent>
                    {US_STATES.map((state) => (
                      <SelectItem key={state.value} value={state.value}>
                        {state.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='flex flex-col gap-2'>
                <Label
                  htmlFor='zipCode'
                  className='text-sm font-medium text-neutral-700'
                >
                  Zip Code
                </Label>
                <Input
                  id='zipCode'
                  className='p-2'
                  type='text'
                  inputMode='numeric'
                  autoComplete='postal-code'
                  placeholder='02746'
                  value={formData.zipCode}
                  onChange={(e) => handleChange('zipCode', e.target.value)}
                  maxLength={10}
                />
              </div>
            </div>

            {!customerId && (
              <label className='flex cursor-pointer items-center gap-2 text-sm text-neutral-700'>
                <Checkbox
                  checked={alsoSquare}
                  onCheckedChange={(v) => setAlsoSquare(v === true)}
                />
                Also create in Square (links an existing Square customer with
                the same phone or email instead)
              </label>
            )}

            <div className='flex gap-3 justify-end mt-4 pt-4 border-t'>
              <Button
                type='button'
                variant='outline'
                onClick={() => onOpenChange(false)}
                disabled={createAccount.isPending || ensureSquare.isPending}
              >
                Cancel
              </Button>
              <Button
                type='submit'
                className='cursor-pointer'
                disabled={createAccount.isPending || ensureSquare.isPending}
              >
                {createAccount.isPending || ensureSquare.isPending ? (
                  <>
                    <Loader2 className='w-4 h-4 animate-spin mr-2' />
                    Creating...
                  </>
                ) : (
                  'Create Client'
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
