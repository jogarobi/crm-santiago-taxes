'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { CalendarIcon, ClockIcon, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CancelAppointmentDialog } from '@/components/CancelAppointmentDialog';
import { useAppointments } from '@/hooks/use-appointments';
import { capitalizeFirst, getRelativeDate } from '@/lib/utils/string';
import type { Appointment } from '@/lib/types/appointment';

/** The client's appointments, with cancel. */
export function AppointmentsTab({ accountId }: { accountId: number }) {
  const { data: appointments, isLoading: appointmentsLoading } =
    useAppointments({ accountId });
  const [cancelAppointmentDialogOpen, setCancelAppointmentDialogOpen] =
    useState(false);
  const [selectedAppointment, setSelectedAppointment] =
    useState<Appointment | null>(null);

  return (
    <>
      <div className='bg-white border rounded-xl p-6'>
        <h3 className='text-lg font-semibold mb-6'>Appointments</h3>
        {appointmentsLoading ? (
          <div className='flex items-center justify-center py-12'>
            <Loader2 className='w-5 h-5 animate-spin text-purple' />
            <span className='ml-2 text-neutral-600 text-sm'>
              Loading appointments...
            </span>
          </div>
        ) : appointments && appointments.length > 0 ? (
          <div className='flex flex-col gap-4'>
            {appointments.map((appointment) => {
              const startDate = appointment.startAt
                ? new Date(appointment.startAt)
                : null;
              const endDate = appointment.endAt
                ? new Date(appointment.endAt)
                : null;
              const relativeDate = appointment.startAt
                ? getRelativeDate(appointment.startAt)
                : '';

              return (
                <div
                  key={appointment.id}
                  className='border rounded-lg p-5 flex flex-col gap-5 hover:border-purple/50 transition-colors'
                >
                  <div className='flex items-start justify-between'>
                    <div className='flex items-center gap-3'>
                      {appointment.status && (
                        <Badge
                          variant='secondary'
                          className={clsx('text-[13px] font-medium w-fit', {
                            'bg-green-100 text-green-700':
                              appointment.status === 'ACCEPTED',
                            'bg-yellow-100 text-yellow-700':
                              appointment.status === 'PENDING',
                            'bg-red-100 text-red-700':
                              appointment.status === 'CANCELLED_BY_CUSTOMER' ||
                              appointment.status === 'CANCELLED_BY_SELLER' ||
                              appointment.status === 'DECLINED',
                            'bg-gray-100 text-gray-700':
                              appointment.status === 'NO_SHOW',
                            'bg-blue-100 text-blue-700':
                              appointment.status !== 'ACCEPTED' &&
                              appointment.status !== 'PENDING' &&
                              appointment.status !== 'CANCELLED_BY_CUSTOMER' &&
                              appointment.status !== 'CANCELLED_BY_SELLER' &&
                              appointment.status !== 'DECLINED' &&
                              appointment.status !== 'NO_SHOW',
                          })}
                        >
                          {capitalizeFirst(
                            appointment.status.replace(/_/g, ' '),
                          )}
                        </Badge>
                      )}
                      {appointment.service && (
                        <h4 className='font-semibold text-[16px]'>
                          {appointment.service}
                        </h4>
                      )}
                    </div>
                    {appointment.status !== 'CANCELLED_BY_CUSTOMER' &&
                      appointment.status !== 'CANCELLED_BY_SELLER' && (
                        <Button
                          variant='outline'
                          size='sm'
                          className='text-red-600 hover:text-red-700 cursor-pointer'
                          onClick={() => {
                            setSelectedAppointment(appointment);
                            setCancelAppointmentDialogOpen(true);
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                  </div>

                  <div className='flex items-center gap-4'>
                    <div className='flex items-center gap-3'>
                      <CalendarIcon className='w-5 h-5 text-neutral-500' />
                      <div className='flex flex-col'>
                        <span className='text-sm font-medium text-neutral-600'>
                          Date
                        </span>
                        <span className='text-[15px] text-neutral-900'>
                          {startDate
                            ? `${relativeDate}${
                                relativeDate !== 'Today'
                                  ? `, ${format(
                                      startDate,
                                      'EEEE, MMMM d, yyyy',
                                    )}`
                                  : ''
                              }`
                            : 'N/A'}
                        </span>
                      </div>
                    </div>

                    <div className='flex items-center gap-3'>
                      <ClockIcon className='w-5 h-5 text-neutral-500' />
                      <div className='flex flex-col'>
                        <span className='text-sm font-medium text-neutral-600'>
                          Time
                        </span>
                        <span className='text-[15px] text-neutral-900'>
                          {startDate && endDate
                            ? `${format(
                                startDate,
                                'h:mm a',
                              )} - ${format(endDate, 'h:mm a')}`
                            : startDate
                              ? format(startDate, 'h:mm a')
                              : 'N/A'}
                          {appointment.durationMinutes && (
                            <span className='text-neutral-500'>
                              {' '}
                              ({appointment.durationMinutes} minutes)
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className='text-center py-12 text-neutral-500'>
            <p>No appointments found</p>
            <p className='text-sm mt-2'>
              This client has no appointments scheduled
            </p>
          </div>
        )}
      </div>
      <CancelAppointmentDialog
        open={cancelAppointmentDialogOpen}
        onOpenChange={setCancelAppointmentDialogOpen}
        appointment={selectedAppointment}
      />
    </>
  );
}
