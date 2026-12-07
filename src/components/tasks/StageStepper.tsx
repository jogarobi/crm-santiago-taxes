'use client';

import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ServiceStage } from '@/lib/types/service-stage';

/**
 * Horizontal stage stepper. Earlier stages show as done, the current one is
 * highlighted. Clicking another stage calls onMove (omit it for read-only).
 */
export function StageStepper({
  stages,
  currentStageId,
  onMove,
  disabled,
}: {
  stages: ServiceStage[];
  currentStageId: number;
  onMove?: (stage: ServiceStage) => void;
  disabled?: boolean;
}) {
  const currentIndex = stages.findIndex((s) => s.id === currentStageId);

  return (
    <ol className='flex flex-wrap items-center gap-1'>
      {stages.map((stage, i) => {
        const done = i < currentIndex;
        const current = i === currentIndex;
        return (
          <li key={stage.id} className='flex items-center gap-1'>
            {i > 0 && (
              <span
                className={cn(
                  'h-px w-4',
                  done || current ? 'bg-purple' : 'bg-neutral-200',
                )}
              />
            )}
            <button
              type='button'
              disabled={disabled || current || !onMove}
              onClick={() => onMove?.(stage)}
              title={current ? 'Current stage' : `Move to ${stage.name}`}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors',
                current && 'border-purple bg-purple text-white',
                done && 'border-purple/40 bg-purple/5 text-purple',
                !done && !current && 'bg-white text-neutral-600',
                onMove &&
                  !current &&
                  !disabled &&
                  'cursor-pointer hover:border-purple',
                disabled && 'opacity-60',
              )}
            >
              {done && <CheckIcon size={12} />}
              {stage.name}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
