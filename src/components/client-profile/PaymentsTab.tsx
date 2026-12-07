'use client';

import { useState } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RangePicker, rangeFromPreset } from '@/components/RangePicker';
import { PaymentSheet } from '@/components/payments/PaymentSheet';
import { statusPill } from '@/components/payments/shared';
import { money } from '@/components/home/ui';
import { usePayments } from '@/hooks/use-payments';
import { fmtDate } from '@/lib/dates';

export function PaymentsTab({
  accountId,
  squareId,
}: {
  accountId: number;
  squareId?: string | null;
}) {
  if (!squareId) {
    return (
      <p className='rounded-xl border bg-background p-5 text-sm text-neutral-600'>
        Link this client to their Square customer to see their payments.
      </p>
    );
  }

  return (
    <ClientPayments key={`${accountId}-${squareId}`} accountId={accountId} />
  );
}

function ClientPayments({ accountId }: { accountId: number }) {
  const [range, setRange] = useState(() => rangeFromPreset('thisYear'));
  const [pageIndex, setPageIndex] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, isLoading, isFetching, isError, error, refetch } = usePayments({
    accountId,
    from: range.from,
    to: range.to,
    pageIndex,
    pageSize: 25,
  });
  const rows = data?.data ?? [];

  return (
    <section
      aria-label='Client payments'
      className='overflow-hidden rounded-xl border bg-background'
    >
      <div className='border-b bg-neutral-50/60 p-3 sm:p-4'>
        <RangePicker
          value={range}
          onChange={(value) => {
            setRange(value);
            setPageIndex(0);
          }}
        />
      </div>

      {isLoading ? (
        <div
          role='status'
          aria-label='Loading payments'
          className='space-y-2 p-4'
        >
          <Skeleton className='h-12 w-full' />
          <Skeleton className='h-12 w-full' />
        </div>
      ) : isError ? (
        <div
          role='alert'
          className='flex flex-wrap items-center gap-3 p-4 text-sm'
        >
          {error.message}
          <Button variant='outline' size='sm' onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className='p-6 text-sm text-neutral-600'>
          No payments in this date range.
        </p>
      ) : (
        <ul className='divide-y' aria-busy={isFetching}>
          {rows.map((payment) => (
            <li key={payment.id}>
              <button
                type='button'
                disabled={isFetching}
                onClick={() => setOpenId(payment.id)}
                className='flex w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-left hover:bg-neutral-50 focus-visible:outline-ring sm:gap-x-5'
              >
                <span className='min-w-0 flex-1'>
                  <span className='block font-medium'>
                    {payment.methodLabel}
                  </span>
                  <span className='block text-sm text-neutral-600'>
                    {fmtDate(payment.createdAt)}
                    {payment.receiptNumber &&
                      ` · Receipt ${payment.receiptNumber}`}
                  </span>
                </span>
                {statusPill(payment.status, payment.refundCents)}
                <span className='font-semibold tabular-nums'>
                  {money(payment.grossCents, payment.currency)}
                </span>
                <ChevronRightIcon
                  aria-hidden='true'
                  className='size-4 shrink-0 text-neutral-500'
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {data && !isError && (pageIndex > 0 || data.meta.totalPages > 1) && (
        <div className='flex flex-wrap items-center justify-between gap-2 border-t p-3 text-sm text-neutral-600'>
          <span>{data.meta.total} payments</span>
          <div className='flex gap-2'>
            <Button
              variant='outline'
              size='sm'
              disabled={isFetching || pageIndex === 0}
              onClick={() => setPageIndex(pageIndex - 1)}
            >
              Previous
            </Button>
            <Button
              variant='outline'
              size='sm'
              disabled={isFetching || pageIndex + 1 >= data.meta.totalPages}
              onClick={() => setPageIndex(pageIndex + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
      <PaymentSheet
        paymentId={openId}
        onOpenChange={(open) => !open && setOpenId(null)}
      />
    </section>
  );
}
