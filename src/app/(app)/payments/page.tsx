'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  ArrowDownToLineIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CreditCardIcon,
  DollarSignIcon,
  Loader2,
  ReceiptIcon,
  RotateCcwIcon,
  SearchIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  RangePicker,
  rangeFromPreset,
  type RangeValue,
} from '@/components/RangePicker';
import { Card, IconBadge, money, type Tone } from '@/components/home/ui';
import { MethodBar } from '@/components/payments/MethodBar';
import { PaymentSheet } from '@/components/payments/PaymentSheet';
import { LinkCustomerMenu } from '@/components/payments/LinkCustomerMenu';
import { methodColor, statusPill } from '@/components/payments/shared';
import { csvUrl, usePayments } from '@/hooks/use-payments';
import { usePermissions } from '@/hooks/use-permissions';
import { cn } from '@/lib/utils';
import { MobileList, MobileListItem } from '@/components/ui/mobile-list';
import type { PaymentSort } from '@/lib/types/payment';

const ALL = 'all';
const PAGE_SIZE = 50;

function Tile({
  icon,
  tone,
  label,
  value,
  sub,
  loading,
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  loading: boolean;
}) {
  return (
    <Card className='flex flex-col gap-2'>
      <div className='flex items-center gap-2'>
        <IconBadge tone={tone} size='sm'>
          {icon}
        </IconBadge>
        <span className='text-sm text-neutral-600'>{label}</span>
      </div>
      {loading ? (
        <Skeleton className='h-7 w-24' />
      ) : (
        <p className='text-2xl leading-none font-semibold tracking-tight'>
          {value}
        </p>
      )}
      <p className='min-h-4 text-xs text-neutral-500'>{loading ? '' : sub}</p>
    </Card>
  );
}

export default function PaymentsPage() {
  const { can } = usePermissions();
  // The server enforces report:export too.
  const canExport = can('report', 'export');
  const [range, setRange] = useState<RangeValue>(() =>
    rangeFromPreset('last30'),
  );
  const [status, setStatus] = useState(ALL);
  const [method, setMethod] = useState(ALL);
  const [sort, setSort] = useState<PaymentSort>('newest');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Payments | Santiago Taxes CRM';
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setQ(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const params = {
    from: range.from,
    to: range.to,
    status: status === ALL ? undefined : status,
    method: method === ALL ? undefined : method,
    q: q || undefined,
    sort,
    pageIndex,
    pageSize: PAGE_SIZE,
  };
  const { data, isLoading, isFetching, isError } = usePayments(params);
  const s = data?.summary;
  const currency = data?.data[0]?.currency ?? 'USD';
  const loading = isLoading || !data;
  const filtersActive = status !== ALL || method !== ALL || !!q;

  // Reset to page 1 whenever the filters change.
  const update =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPageIndex(0);
    };

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h1 className='text-2xl font-semibold tracking-tight'>Payments</h1>
          <p className='mt-1 text-sm text-neutral-500'>
            {format(new Date(range.from), 'MMM d, yyyy')} –{' '}
            {format(new Date(range.to), 'MMM d, yyyy')}
            {isFetching && !isLoading && (
              <Loader2 className='ml-2 inline size-3.5 animate-spin' />
            )}
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <RangePicker value={range} onChange={update(setRange)} />
          {canExport && (
            <Button variant='outline' size='sm' asChild>
              <a href={csvUrl.payments(params)}>
                <ArrowDownToLineIcon /> Export CSV
              </a>
            </Button>
          )}
        </div>
      </div>

      <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
        <Tile
          loading={loading}
          tone='green'
          icon={<DollarSignIcon size={14} />}
          label='Net collected'
          value={s && money(s.netCents, currency)}
          sub={s && `${money(s.grossCents, currency)} charged`}
        />
        <Tile
          loading={loading}
          tone='purple'
          icon={<ReceiptIcon size={14} />}
          label='Payments'
          value={s?.count.toLocaleString()}
          sub={s && s.count > 0 && `${money(s.averageCents, currency)} average`}
        />
        <Tile
          loading={loading}
          tone='amber'
          icon={<RotateCcwIcon size={14} />}
          label='Refunds'
          value={s && money(s.refundCents, currency)}
          sub={
            s &&
            `${s.refundedCount} payment${s.refundedCount === 1 ? '' : 's'} refunded`
          }
        />
        <Tile
          loading={loading}
          tone='blue'
          icon={<CreditCardIcon size={14} />}
          label='Square fees'
          value={s && money(s.feeCents, currency)}
          sub={
            s &&
            s.grossCents > 0 &&
            `${((s.feeCents / s.grossCents) * 100).toFixed(1)}% of charged`
          }
        />
      </div>

      <Card className='flex flex-col gap-4 p-0'>
        <div className='flex flex-col gap-4 p-5 pb-0'>
          {s && data && s.byMethod.length > 0 && (
            <div className='flex flex-col gap-2'>
              <p className='text-sm font-medium text-neutral-700'>
                By payment method
              </p>
              <MethodBar
                items={s.byMethod}
                allMethods={data.facets.methods}
                currency={currency}
              />
            </div>
          )}

          <div className='flex flex-wrap items-center gap-2'>
            <div className='relative min-w-56 flex-1'>
              <SearchIcon className='absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400' />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPageIndex(0);
                }}
                placeholder='Search customer, receipt # or card…'
                className='h-9 w-full rounded-md border border-input bg-transparent pr-3 pl-9 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'
              />
            </div>
            <Select value={status} onValueChange={update(setStatus)}>
              <SelectTrigger className='h-9 w-36'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                {(data?.facets.statuses ?? []).map((st) => (
                  <SelectItem key={st} value={st}>
                    {st.charAt(0) + st.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={method} onValueChange={update(setMethod)}>
              <SelectTrigger className='h-9 w-40'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All methods</SelectItem>
                {(data?.facets.methods ?? []).map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sort}
              onValueChange={(v) => update(setSort)(v as PaymentSort)}
            >
              <SelectTrigger className='h-9 w-36'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='newest'>Newest first</SelectItem>
                <SelectItem value='oldest'>Oldest first</SelectItem>
                <SelectItem value='largest'>Largest first</SelectItem>
                <SelectItem value='smallest'>Smallest first</SelectItem>
              </SelectContent>
            </Select>
            {filtersActive && (
              <Button
                variant='ghost'
                size='sm'
                onClick={() => {
                  setStatus(ALL);
                  setMethod(ALL);
                  setSearch('');
                  setPageIndex(0);
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {isError ? (
          <p className='p-8 text-center text-sm text-red-700'>
            Couldn&apos;t load payments from Square. Try again in a moment.
          </p>
        ) : loading ? (
          <div className='flex flex-col gap-2 p-5'>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className='h-10 w-full' />
            ))}
          </div>
        ) : data.data.length === 0 ? (
          <div className='flex flex-col items-center gap-2 py-14 text-sm text-neutral-500'>
            <CreditCardIcon className='size-7 text-neutral-300' />
            No payments{' '}
            {filtersActive ? 'match these filters' : 'in this period'}.
          </div>
        ) : (
          <>
            <MobileList className='border-t'>
              {data.data.map((p) => (
                <MobileListItem
                  key={p.id}
                  onClick={() => setOpenId(p.id)}
                  title={
                    <span className={cn(!p.customer && 'text-neutral-400')}>
                      {p.customer?.name ?? 'No customer'}
                    </span>
                  }
                  aside={
                    <span className='text-right font-medium tabular-nums'>
                      {money(p.grossCents, p.currency)}
                      {p.refundCents > 0 && (
                        <span className='block text-xs font-normal text-amber-700'>
                          −{money(p.refundCents, p.currency)} refunded
                        </span>
                      )}
                      {p.status !== 'COMPLETED' && (
                        <span className='mt-1 block'>
                          {statusPill(p.status, p.refundCents)}
                        </span>
                      )}
                    </span>
                  }
                  meta={[
                    format(new Date(p.createdAt), 'MMM d, h:mm a'),
                    p.methodLabel,
                  ]}
                />
              ))}
            </MobileList>
            <div className='hidden overflow-x-auto md:block'>
              <table className='w-full text-sm'>
                <thead className='border-y bg-neutral-50 text-left text-xs text-neutral-500'>
                  <tr>
                    <th className='px-5 py-2.5 font-medium'>Date</th>
                    <th className='px-5 py-2.5 font-medium'>Customer</th>
                    <th className='px-5 py-2.5 font-medium'>Method</th>
                    <th className='px-5 py-2.5 font-medium'>Status</th>
                    <th className='px-5 py-2.5 text-right font-medium'>
                      Amount
                    </th>
                    <th className='px-5 py-2.5 text-right font-medium'>Net</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-neutral-100'>
                  {data.data.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setOpenId(p.id)}
                      className='cursor-pointer hover:bg-neutral-50/70'
                    >
                      <td className='px-5 py-3 whitespace-nowrap text-neutral-600'>
                        {format(new Date(p.createdAt), 'MMM d, h:mm a')}
                      </td>
                      <td className='px-5 py-3'>
                        {p.customer?.businessPath ? (
                          <Link
                            href={p.customer.businessPath}
                            onClick={(e) => e.stopPropagation()}
                            className='font-medium text-neutral-900 hover:text-purple'
                          >
                            {p.customer.name}
                          </Link>
                        ) : p.customer?.accountId ? (
                          <Link
                            href={`/clients/${p.customer.accountId}`}
                            onClick={(e) => e.stopPropagation()}
                            className='font-medium text-neutral-900 hover:text-purple'
                          >
                            {p.customer.name}
                          </Link>
                        ) : (
                          <span
                            className={cn(
                              p.customer
                                ? 'text-neutral-800'
                                : 'text-neutral-400',
                            )}
                          >
                            {p.customer?.name ?? 'No customer'}
                          </span>
                        )}
                        {p.customer &&
                          !p.customer.accountId &&
                          !p.customer.businessId && (
                          <LinkCustomerMenu
                            squareCustomerId={p.customer.squareId}
                            name={p.customer.name}
                          />
                        )}
                      </td>
                      <td className='px-5 py-3 whitespace-nowrap text-neutral-700'>
                        <span className='flex items-center gap-2'>
                          <span
                            className='size-2 rounded-full'
                            style={{
                              backgroundColor: methodColor(
                                p.sourceType === 'CARD'
                                  ? 'Card'
                                  : p.methodLabel,
                                data.facets.methods,
                              ),
                            }}
                          />
                          {p.methodLabel}
                        </span>
                      </td>
                      <td className='px-5 py-3'>
                        {statusPill(p.status, p.refundCents)}
                      </td>
                      <td className='px-5 py-3 text-right font-medium whitespace-nowrap tabular-nums'>
                        {money(p.grossCents, p.currency)}
                        {p.refundCents > 0 && (
                          <span className='block text-xs font-normal text-amber-700'>
                            −{money(p.refundCents, p.currency)} refunded
                          </span>
                        )}
                      </td>
                      <td className='px-5 py-3 text-right whitespace-nowrap text-neutral-600 tabular-nums'>
                        {p.status === 'COMPLETED'
                          ? money(p.netCents, p.currency)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {data && data.meta.totalPages > 1 && (
          <div className='flex items-center justify-between border-t px-5 py-3 text-sm text-neutral-600'>
            <span>
              {data.meta.pageIndex * data.meta.pageSize + 1}–
              {Math.min(
                (data.meta.pageIndex + 1) * data.meta.pageSize,
                data.meta.total,
              )}{' '}
              of {data.meta.total.toLocaleString()}
            </span>
            <div className='flex gap-1'>
              <Button
                variant='outline'
                size='icon'
                aria-label='Previous page'
                disabled={pageIndex === 0}
                onClick={() => setPageIndex((i) => i - 1)}
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                variant='outline'
                size='icon'
                aria-label='Next page'
                disabled={pageIndex >= data.meta.totalPages - 1}
                onClick={() => setPageIndex((i) => i + 1)}
              >
                <ChevronRightIcon />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <PaymentSheet
        paymentId={openId}
        onOpenChange={(o) => !o && setOpenId(null)}
      />
    </div>
  );
}
