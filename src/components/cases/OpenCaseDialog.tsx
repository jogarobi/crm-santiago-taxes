'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useOpenCase } from '@/hooks/use-cases';
import { useServices } from '@/hooks/use-services';
import { useServiceStages } from '@/hooks/use-service-stages';
import { useCurrentStaff, useStaff } from '@/hooks/use-staff';

const UNASSIGNED = 'none';

/** Opens a case for a client or a business. */
export function OpenCaseDialog({
  open,
  onOpenChange,
  accountId,
  businessId,
  onOpened,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId?: number;
  businessId?: number;
  onOpened?: (caseId: number) => void;
}) {
  const { data: servicesData } = useServices({ isActive: true, limit: 100 });
  const { data: staffData } = useStaff({ pageSize: 100 });
  const { data: me } = useCurrentStaff();
  const openCase = useOpenCase();

  const [serviceId, setServiceId] = useState('');
  const [owner, setOwner] = useState<string | null>(null);
  const [nextStep, setNextStep] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: stages, isLoading: stagesLoading } = useServiceStages(
    serviceId ? Number(serviceId) : null,
  );
  const noStages = !!serviceId && !stagesLoading && (stages?.length ?? 0) === 0;
  // Default owner: the person opening the case.
  const effectiveOwner = owner ?? (me ? String(me.id) : UNASSIGNED);

  const reset = () => {
    setServiceId('');
    setOwner(null);
    setNextStep('');
    setDueDate('');
    setError(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const submit = async () => {
    setError(null);
    try {
      const res = await openCase.mutateAsync({
        serviceId: Number(serviceId),
        accountId,
        businessId,
        staffId: effectiveOwner === UNASSIGNED ? null : Number(effectiveOwner),
        nextStep: nextStep.trim() || null,
        dueAt: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null,
      });
      handleOpenChange(false);
      onOpened?.(res.case.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to open case');
    }
  };

  const services = (servicesData?.services ?? [])
    .slice()
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='max-w-lg'>
        <DialogHeader>
          <DialogTitle>Open case</DialogTitle>
          <DialogDescription>
            Start tracking a service from intake to done. It starts at the
            service&apos;s first stage.
          </DialogDescription>
        </DialogHeader>

        <div className='flex flex-col gap-4'>
          <div className='flex flex-col gap-1.5'>
            <Label>Service</Label>
            <Select value={serviceId} onValueChange={setServiceId}>
              <SelectTrigger>
                <SelectValue placeholder='Choose a service' />
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {serviceId && stagesLoading && (
              <p className='text-xs text-neutral-500'>Checking stages…</p>
            )}
            {stages && stages.length > 0 && (
              <p className='text-xs text-neutral-500'>
                Stages: {stages.map((s) => s.name).join(' → ')}
              </p>
            )}
            {noStages && (
              <p className='text-xs text-amber-700'>
                This service has no stages yet. Add them in{' '}
                <Link href='/settings' className='underline'>
                  Settings → Services &amp; stages
                </Link>{' '}
                first.
              </p>
            )}
          </div>

          <div className='flex flex-col gap-1.5'>
            <Label>Owner</Label>
            <Select value={effectiveOwner} onValueChange={setOwner}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
                {(staffData?.data ?? []).map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.firstName} {s.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className='flex flex-col gap-1.5'>
            <Label>Next step</Label>
            <Input
              value={nextStep}
              onChange={(e) => setNextStep(e.target.value)}
              placeholder='e.g. Collect W-2s'
            />
          </div>

          <div className='flex flex-col gap-1.5'>
            <Label>Due date</Label>
            <Input
              type='date'
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className='w-48'
            />
          </div>

          {error && <p className='text-sm text-red-600'>{error}</p>}
        </div>

        <DialogFooter>
          <Button variant='outline' onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className='bg-purple'
            disabled={
              !serviceId || noStages || stagesLoading || openCase.isPending
            }
            onClick={submit}
          >
            {openCase.isPending && <Loader2 className='animate-spin' />}
            Open case
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
