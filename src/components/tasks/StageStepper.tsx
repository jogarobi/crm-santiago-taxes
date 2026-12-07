'use client';

import { CheckIcon } from 'lucide-react';
import { StageProgress } from '@/components/tasks/StageProgress';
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
    <div className='flex min-w-0 flex-col gap-2.5'>
      <StageProgress stages={stages} currentStageId={currentStageId} />
      <ol className='flex flex-wrap items-center gap-1'>
        {stages.map((stage, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex;
          return (
            <li
              key={stage.id}
              className='flex min-w-0 max-w-full items-center gap-1'
            >
              {i > 0 && (
                <span
                  className={cn(
                    'h-px w-4 shrink-0',
                    done || current ? 'bg-purple' : 'bg-neutral-200',
                  )}
                />
              )}
              <button
                type='button'
                aria-current={current ? 'step' : undefined}
                disabled={disabled || current || !onMove}
                onClick={() => onMove?.(stage)}
                title={current ? 'Current stage' : `Move to ${stage.name}`}
                className={cn(
                  'flex min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left text-xs transition-colors [overflow-wrap:anywhere]',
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
                {done && <CheckIcon size={12} className='shrink-0' />}
                {stage.name}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
