import type { ServiceStage } from '@/lib/types/service-stage';

export function StageProgress({
  stages,
  currentStageId,
}: {
  stages: ServiceStage[];
  currentStageId: number | null | undefined;
}) {
  const current = stages.findIndex((stage) => stage.id === currentStageId);
  if (current < 0) return null;

  const position = current + 1;
  const label = `Stage ${position} of ${stages.length}`;

  return (
    <div className='flex min-w-0 items-center gap-2'>
      <div
        role='progressbar'
        aria-label='Service stage'
        aria-valuemin={0}
        aria-valuemax={stages.length}
        aria-valuenow={position}
        aria-valuetext={`${label}: ${stages[current].name}`}
        className='h-1.5 min-w-6 flex-1 overflow-hidden rounded-full bg-neutral-200'
      >
        <div
          className='h-full rounded-full bg-brand'
          style={{ width: `${(position / stages.length) * 100}%` }}
        />
      </div>
      <span
        aria-hidden='true'
        className='shrink-0 text-xs text-neutral-600 tabular-nums'
      >
        {label}
      </span>
    </div>
  );
}
