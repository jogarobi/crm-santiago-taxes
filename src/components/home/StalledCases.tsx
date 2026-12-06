'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { CaseCard } from '@/components/cases/CaseCard';
import { CaseDrawer } from '@/components/cases/CaseDrawer';
import { useCases } from '@/hooks/use-cases';
import { useStalledCaseDays } from '@/hooks/use-settings';
import { Card } from '@/components/home/ui';

/** Open cases with no stage change and no history for N days (Settings). */
export function StalledCases() {
  const days = useStalledCaseDays();
  const { data: cases, isLoading } = useCases({ stalled: true });
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <Card className='flex flex-col gap-3'>
      <div className='flex items-center justify-between'>
        <h2 className='font-semibold text-neutral-900'>Stalled cases</h2>
        <Link
          href='/settings'
          className='text-xs text-neutral-500 hover:underline'
        >
          No movement in {days}+ days
        </Link>
      </div>
      {isLoading ? (
        <Loader2 className='size-4 animate-spin text-purple' />
      ) : !cases || cases.length === 0 ? (
        <p className='py-4 text-sm text-neutral-500'>Nothing stalled. 🎉</p>
      ) : (
        <div className='grid gap-2 md:grid-cols-2'>
          {cases.slice(0, 8).map((c) => (
            <CaseCard
              key={c.id}
              c={c}
              showParty
              onClick={() => setSelected(c.id)}
            />
          ))}
          {cases.length > 8 && (
            <p className='text-xs text-neutral-500'>
              and {cases.length - 8} more
            </p>
          )}
        </div>
      )}
      <CaseDrawer
        caseId={selected}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </Card>
  );
}
