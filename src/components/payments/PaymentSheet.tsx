'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import { ExternalLinkIcon, Loader2 } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { usePayment } from '@/hooks/use-payments';
import { money } from '@/components/home/ui';
import { statusPill } from '@/components/payments/shared';

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className='flex justify-between text-sm'>
      <span className='text-neutral-500'>{label}</span>
      <span
        className={
          strong ? 'font-semibold text-neutral-900' : 'text-neutral-800'
        }
      >
        {value}
      </span>
    </div>
  );
}

/** One Square payment: amounts, fees, what was bought, customer, receipt. */
export function PaymentSheet({
  paymentId,
  onOpenChange,
}: {
  paymentId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: p, isLoading, isError } = usePayment(paymentId);

  return (
    <Sheet open={paymentId !== null} onOpenChange={onOpenChange}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-md'>
        <SheetHeader>
          <SheetTitle>Payment</SheetTitle>
          <SheetDescription>
            {p
              ? format(new Date(p.createdAt), "EEEE, MMM d, yyyy 'at' h:mm a")
              : ''}
          </SheetDescription>
        </SheetHeader>
        {isLoading ? (
          <div className='flex items-center gap-2 p-4 text-sm text-neutral-500'>
            <Loader2 className='size-4 animate-spin' /> Loading payment...
          </div>
        ) : isError || !p ? (
          <p className='p-4 text-sm text-red-700'>
            Couldn&apos;t load this payment.
          </p>
        ) : (
          <div className='flex flex-col gap-6 px-4 pb-8'>
            <div className='flex items-center justify-between'>
              <p className='text-3xl font-semibold tracking-tight'>
                {money(p.grossCents, p.currency)}
              </p>
              {statusPill(p.status, p.refundCents)}
            </div>

            <div className='flex flex-col gap-1.5 rounded-xl bg-neutral-50 p-4'>
              <Row label='Charged' value={money(p.grossCents, p.currency)} />
              {p.refundCents > 0 && (
                <Row
                  label='Refunded'
                  value={`−${money(p.refundCents, p.currency)}`}
                />
              )}
              {p.feeCents > 0 && (
                <Row
                  label='Square fees'
                  value={`−${money(p.feeCents, p.currency)}`}
                />
              )}
              <div className='my-1 border-t' />
              <Row label='Net' value={money(p.netCents, p.currency)} strong />
            </div>

            <div className='flex flex-col gap-2 text-sm'>
              <Row label='Method' value={p.methodLabel} />
              <Row
                label='Customer'
                value={p.customer?.name ?? 'No customer attached'}
              />
              {p.customer?.accountId && (
                <Link
                  href={`/clients/${p.customer.accountId}`}
                  className='self-end text-sm text-purple hover:underline'
                >
                  Open client profile
                </Link>
              )}
              {p.receiptNumber && (
                <Row label='Receipt #' value={p.receiptNumber} />
              )}
            </div>

            {p.lines.length > 0 && (
              <div className='flex flex-col gap-2'>
                <h3 className='text-sm font-semibold'>What was paid for</h3>
                <ul className='divide-y rounded-xl border'>
                  {p.lines.map((l, i) => (
                    <li
                      key={i}
                      className='flex justify-between px-3 py-2 text-sm'
                    >
                      <span>
                        {l.name}
                        {l.quantity > 1 && (
                          <span className='text-neutral-500'>
                            {' '}
                            × {l.quantity}
                          </span>
                        )}
                      </span>
                      <span className='font-medium'>
                        {money(l.cents, p.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {p.note && (
              <div className='flex flex-col gap-1'>
                <h3 className='text-sm font-semibold'>Note</h3>
                <p className='text-sm text-neutral-700'>{p.note}</p>
              </div>
            )}

            {p.receiptUrl && (
              <a
                href={p.receiptUrl}
                target='_blank'
                rel='noopener noreferrer'
                className='flex items-center gap-1.5 text-sm text-purple hover:underline'
              >
                View Square receipt <ExternalLinkIcon className='size-3.5' />
              </a>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
