'use client';

import { useState } from 'react';
import { BriefcaseIcon, Loader2, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CaseCard } from '@/components/cases/CaseCard';
import { CaseDrawer } from '@/components/cases/CaseDrawer';
import { useCases } from '@/hooks/use-cases';
import { cn } from '@/lib/utils';
import type { CaseStatusFilter } from '@/lib/types/case';

/**
 * Cases for a client or business. variant="panel" is the "What we're working
 * on" strip under the summary header (open cases only); variant="full" is the
 * Cases tab with an open/closed/all filter.
 */
export function CasesPanel({
  accountId,
  businessId,
  variant,
  onOpenCase,
}: {
  accountId?: number;
  businessId?: number;
  variant: 'panel' | 'full';
  onOpenCase: () => void;
}) {
  const [status, setStatus] = useState<CaseStatusFilter>('open');
  const [selected, setSelected] = useState<number | null>(null);
  const {
    data: cases,
    isLoading,
    isError,
    refetch,
  } = useCases({
    accountId,
    businessId,
    status: variant === 'panel' ? 'open' : status,
  });

  // Keep the panel out of the way when there is nothing open.
  if (
    variant === 'panel' &&
    !isLoading &&
    !isError &&
    (cases?.length ?? 0) === 0
  ) {
    return (
      <>
        <div className='flex items-center justify-between rounded-xl border border-dashed bg-white px-5 py-3 text-sm text-neutral-500'>
          <span className='flex items-center gap-2'>
            <BriefcaseIcon size={15} /> No open cases.
          </span>
          <Button
            variant='ghost'
            size='sm'
            className='cursor-pointer text-purple'
            onClick={onOpenCase}
          >
            <PlusIcon /> Open case
          </Button>
        </div>
        <CaseDrawer
          caseId={selected}
          onOpenChange={(o) => !o && setSelected(null)}
        />
      </>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        variant === 'full' && 'rounded-xl border bg-white p-6',
      )}
    >
      <div className='flex items-center justify-between'>
        <h3 className={cn('font-semibold', variant === 'full' && 'text-lg')}>
          {variant === 'panel' ? "What we're working on" : 'Cases'}
        </h3>
        <div className='flex items-center gap-2'>
          {variant === 'full' &&
            (['open', 'closed', 'all'] as const).map((s) => (
              <button
                key={s}
                type='button'
                onClick={() => setStatus(s)}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1 text-sm capitalize',
                  status === s
                    ? 'border-purple bg-purple text-white'
                    : 'bg-white text-neutral-700 hover:bg-neutral-50',
                )}
              >
                {s}
              </button>
            ))}
          <Button
            size='sm'
            variant={variant === 'panel' ? 'outline' : 'default'}
            className={cn('cursor-pointer', variant === 'full' && 'bg-purple')}
            onClick={onOpenCase}
          >
            <PlusIcon /> Open case
          </Button>
        </div>
      </div>

      {isError ? (
        <p className='py-4 text-sm text-neutral-500'>
          Couldn&apos;t load cases.{' '}
          <button
            type='button'
            className='cursor-pointer text-purple hover:underline'
            onClick={() => refetch()}
          >
            Retry
          </button>
        </p>
      ) : isLoading ? (
        <div className='flex items-center gap-2 py-4 text-sm text-neutral-500'>
          <Loader2 className='size-4 animate-spin' /> Loading cases...
        </div>
      ) : (cases?.length ?? 0) === 0 ? (
        <p className='py-6 text-center text-sm text-neutral-500'>No cases.</p>
      ) : (
        <div
          className={cn(
            'grid gap-3',
            variant === 'panel' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2',
          )}
        >
          {cases!.map((c) => (
            <CaseCard key={c.id} c={c} onClick={() => setSelected(c.id)} />
          ))}
        </div>
      )}

      <CaseDrawer
        caseId={selected}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </div>
  );
}
