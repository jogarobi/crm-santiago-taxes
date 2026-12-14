'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  CalendarIcon,
  ChevronDownIcon,
  ClockIcon,
  Loader2,
  TriangleAlertIcon,
  UserIcon,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { StatusBadge } from '@/components/StatusBadge';
import { StaffName } from '@/components/StaffName';
import { CreateClientDialog } from '@/components/CreateClientDialog';
import { LinkClientDialog } from '@/components/LinkClientDialog';
import { CancelAppointmentDialog } from '@/components/CancelAppointmentDialog';
import { useAppointment, useSyncAppointment } from '@/hooks/use-appointments';
import { fmtDateTime } from '@/lib/dates';
import { getRelativeDate } from '@/lib/utils/string';
import type { Appointment } from '@/lib/types/appointment';
import { ShareInChatButton } from '@/components/chat/ShareInChat';

const CANCELLED = ['CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SELLER'];

/** "Yesterday, Monday, December 7, 2026" and "11:30 AM - 12:00 PM". */
export function formatAppointmentTime(
  startAt: string,
  endAt?: string,
): { date: string; time: string } {
  const start = new Date(startAt);
  const relative = getRelativeDate(startAt);
  const date =
    relative === 'Today'
      ? 'Today'
      : `${relative}, ${format(start, 'EEEE, MMMM d, yyyy')}`;
  const startTime = format(start, 'h:mm a');
  return {
    date,
    time: endAt
      ? `${startTime} - ${format(new Date(endAt), 'h:mm a')}`
      : startTime,
  };
}

/**
 * Appointment details: status, link to a CRM client (create or link when the
 * Square customer isn't synced), date and time, and cancel.
 */
export function AppointmentDetailsDialog({
  appointment,
  open,
  onOpenChange,
  loading,
}: {
  appointment: Appointment | null | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
}) {
  const sync = useSyncAppointment();
  const [creating, setCreating] = useState(false);
  const [linking, setLinking] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const syncTo = async (accountId: number) => {
    if (!appointment?.id) return;
    try {
      await sync.mutateAsync({
        id: appointment.id,
        accountId,
        customerId: appointment.customerId,
      });
      setLinking(false);
      onOpenChange(false);
    } catch (error) {
      console.error(
        'Error syncing appointment:',
        error instanceof Error ? error.message : error,
      );
    }
  };

  const when = appointment?.startAt
    ? formatAppointmentTime(appointment.startAt, appointment.endAt)
    : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle className='text-xl'>
              {appointment?.service || 'Appointment details'}
            </DialogTitle>
            {appointment?.recordId != null && (
              <div>
                <ShareInChatButton
                  target={{
                    entityType: 'appointment',
                    entityId: appointment.recordId,
                    label: [
                      appointment.service || 'Appointment',
                      appointment.accountName,
                      appointment.startAt &&
                        formatAppointmentTime(appointment.startAt).date,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  }}
                />
              </div>
            )}
          </DialogHeader>

          {!appointment ? (
            <div className='flex items-center gap-2 py-6 text-sm text-neutral-500'>
              {loading ? (
                <>
                  <Loader2 className='size-4 animate-spin text-purple' />
                  Loading appointment…
                </>
              ) : (
                "Couldn't load this appointment."
              )}
            </div>
          ) : (
            <div className='mt-2 flex flex-col gap-4'>
              {appointment.status && (
                <StatusBadge kind='appointment' status={appointment.status} />
              )}

              {!appointment.accountId && (
                <div className='my-2 flex gap-3 rounded-lg border p-4'>
                  <TriangleAlertIcon
                    className='w-6 shrink-0 text-destructive'
                    strokeWidth={2.4}
                  />
                  <div>
                    <h4 className='mb-1 text-[15px] font-semibold text-destructive'>
                      Client not synced
                    </h4>
                    <p className='mb-4 text-sm text-destructive'>
                      This appointment has a customer which is not linked to a
                      CRM client.
                    </p>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button className='cursor-pointer'>
                          <span>Sync client</span>
                          <ChevronDownIcon />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='start'>
                        <DropdownMenuItem onClick={() => setCreating(true)}>
                          Create new
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setLinking(true)}>
                          Link to existing one
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              )}

              {when && (
                <>
                  <Detail icon={CalendarIcon} label='Date'>
                    {when.date}
                  </Detail>
                  <Detail icon={ClockIcon} label='Time'>
                    {when.time}
                    {appointment.durationMinutes &&
                      ` (${appointment.durationMinutes} minutes)`}
                  </Detail>
                </>
              )}

              {appointment.accountName && (
                <Detail icon={UserIcon} label='Client'>
                  {appointment.accountId ? (
                    <Link
                      href={`/clients/${appointment.accountId}`}
                      className='text-purple hover:underline'
                    >
                      {appointment.accountName}
                    </Link>
                  ) : (
                    appointment.accountName
                  )}
                </Detail>
              )}

              <div className='mt-3 flex flex-col gap-2 border-t pt-6 text-sm text-neutral-500'>
                {appointment.createdBy && (
                  <p>
                    Booked by: <StaffName id={appointment.createdBy} />
                  </p>
                )}
                {appointment.createdAt && (
                  <p>Created on: {fmtDateTime(appointment.createdAt)}</p>
                )}
              </div>

              {!CANCELLED.includes(appointment.status ?? '') && (
                <div className='mt-4 flex justify-end border-t pt-4'>
                  <Button
                    variant='outline'
                    className='cursor-pointer text-red-600 hover:text-red-700'
                    onClick={() => {
                      onOpenChange(false);
                      setCancelling(true);
                    }}
                  >
                    Cancel appointment
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <CreateClientDialog
        open={creating}
        onOpenChange={setCreating}
        customerId={appointment?.customerId}
        customerName={appointment?.accountName}
        onSuccess={syncTo}
      />
      <LinkClientDialog
        open={linking}
        onOpenChange={setLinking}
        onSelect={syncTo}
        isLinking={sync.isPending}
        customerName={appointment?.accountName}
      />
      <CancelAppointmentDialog
        open={cancelling}
        onOpenChange={setCancelling}
        appointment={appointment ?? null}
      />
    </>
  );
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof CalendarIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className='flex items-center gap-3'>
      <Icon className='size-5 shrink-0 text-neutral-500' />
      <div className='flex flex-col'>
        <span className='text-sm font-medium text-neutral-600'>{label}</span>
        <span className='text-[15px] text-neutral-900'>{children}</span>
      </div>
    </div>
  );
}

/** Loads an appointment by id (CRM id or Square id) and shows its details. */
export function AppointmentDetailsById({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const { data, isLoading } = useAppointment(id ?? '');
  return (
    <AppointmentDetailsDialog
      appointment={id ? data : null}
      loading={isLoading}
      open={id !== null}
      onOpenChange={(o) => !o && onClose()}
    />
  );
}
