'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useBookkeepingBoard,
  useSetReconciledThrough,
} from '@/hooks/use-bookkeeping';
import { parseMonth, targetMonth } from '@/lib/bookkeeping';
import { fmtDate } from '@/lib/dates';
import { cn } from '@/lib/utils';
import type { BookkeepingRow } from '@/lib/types/bookkeeping';

function behindLabel(n: number | null): string {
  if (n === null) return 'Never reconciled';
  if (n === 0) return 'Up to date';
  return `${n} month${n === 1 ? '' : 's'} behind`;
}

function behindClass(n: number | null): string {
  if (n === 0) return 'bg-green-50 text-green-700';
  if (n === 1) return 'bg-amber-50 text-amber-700';
  return 'bg-red-50 text-red-700';
}

function ReconciledCell({ row }: { row: BookkeepingRow }) {
  const setMonth = useSetReconciledThrough();
  const current = row.reconciledThrough
    ? row.reconciledThrough.slice(0, 7)
    : '';
  const [error, setError] = useState<string | null>(null);
  const max = format(new Date(), 'yyyy-MM');

  return (
    <div className='flex flex-col gap-1'>
      <div className='flex items-center gap-2'>
        <Input
          type='month'
          defaultValue={current}
          max={max}
          className='h-8 w-40'
          disabled={setMonth.isPending}
          onChange={async (e) => {
            const value = e.target.value || null;
            if (value === (current || null)) return;
            setError(null);
            try {
              await setMonth.mutateAsync({
                businessId: row.businessId,
                month: value,
              });
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Failed to update');
            }
          }}
        />
        {setMonth.isPending && (
          <Loader2 className='size-4 animate-spin text-purple' />
        )}
      </div>
      {error && <span className='text-xs text-red-600'>{error}</span>}
    </div>
  );
}

export default function BookkeepingPage() {
  const { data: rows, isLoading, isError } = useBookkeepingBoard();

  useEffect(() => {
    document.title = 'Bookkeeping | Santiago Taxes CRM';
  }, []);

  return (
    <div className='flex flex-col gap-6'>
      <div>
        <h1 className='text-2xl font-semibold tracking-tight'>Bookkeeping</h1>
        <p className='mt-1 text-sm text-neutral-600'>
          Businesses with an open Bookkeeping case. Books should be reconciled
          through {format(targetMonth(), 'MMMM yyyy')}.
        </p>
      </div>

      <div className='overflow-hidden rounded-lg border bg-white'>
        {isLoading ? (
          <div className='flex items-center gap-2 p-6 text-sm text-neutral-500'>
            <Loader2 className='size-4 animate-spin' /> Loading...
          </div>
        ) : isError ? (
          <p className='p-6 text-sm text-red-700'>
            Couldn&apos;t load the board.
          </p>
        ) : !rows || rows.length === 0 ? (
          <p className='p-6 text-sm text-neutral-500'>
            No open Bookkeeping cases. Open one from a business profile.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='p-4'>Business</TableHead>
                <TableHead className='p-4'>Owner</TableHead>
                <TableHead className='p-4'>Reconciled through</TableHead>
                <TableHead className='p-4'>Status</TableHead>
                <TableHead className='p-4'>Last activity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.caseId}>
                  <TableCell className='p-4'>
                    {row.accountId ? (
                      <Link
                        href={`/clients/${row.accountId}/businesses/${row.businessId}`}
                        className='font-medium text-purple hover:underline'
                      >
                        {row.businessName}
                      </Link>
                    ) : (
                      <span className='font-medium'>{row.businessName}</span>
                    )}
                    {row.stageName && (
                      <p className='text-xs text-neutral-500'>
                        {row.stageName}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className='p-4 text-sm'>
                    {row.staffName ?? (
                      <span className='text-neutral-400'>Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell className='p-4'>
                    <ReconciledCell
                      key={row.reconciledThrough ?? 'none'}
                      row={row}
                    />
                    {row.reconciledThrough && (
                      <p className='mt-1 text-xs text-neutral-500'>
                        {format(parseMonth(row.reconciledThrough), 'MMMM yyyy')}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className='p-4'>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-1 text-xs font-medium',
                        behindClass(row.monthsBehind),
                      )}
                    >
                      {behindLabel(row.monthsBehind)}
                    </span>
                  </TableCell>
                  <TableCell className='p-4 text-sm text-neutral-600'>
                    {row.lastActivityAt ? fmtDate(row.lastActivityAt) : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
