'use client';

import { useState } from 'react';
import { ListOrderedIcon, Loader2, TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { HistoryTab } from '@/components/HistoryTab';
import { TasksList } from '@/components/TasksList';
import { CaseStageStepper } from '@/components/cases/CaseStageStepper';
import { CaseStagesEditor } from '@/components/cases/CaseStagesEditor';
import {
  useCase,
  useCaseStageMutations,
  useDeleteCase,
  useUpdateCase,
} from '@/hooks/use-cases';
import { useStaff } from '@/hooks/use-staff';
import { fmtDate } from '@/lib/dates';
import type { CaseDetail, ServiceStage } from '@/lib/types/case';

const UNASSIGNED = 'none';

function toDateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}

function CaseBody({ c, onClose }: { c: CaseDetail; onClose: () => void }) {
  const update = useUpdateCase();
  const remove = useDeleteCase();
  const stageEdits = useCaseStageMutations(c.id);
  const [editingStages, setEditingStages] = useState(false);
  const { data: staffData } = useStaff({ pageSize: 100 });
  const [nextStep, setNextStep] = useState(c.nextStep ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = async (input: Parameters<typeof update.mutateAsync>[0]) => {
    setError(null);
    try {
      await update.mutateAsync(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update case');
    }
  };

  const move = (stage: ServiceStage) => {
    const verb = stage.isTerminal
      ? 'Complete this case'
      : `Move to "${stage.name}"`;
    if (confirm(`${verb}? Tasks set up for that stage will be created.`)) {
      save({ id: c.id, stageId: stage.id });
    }
  };

  return (
    <div className='flex flex-col gap-6 px-4 pb-8'>
      <section className='flex flex-col gap-2'>
        <div className='flex items-center justify-between gap-2'>
          <Label className='flex items-center gap-2'>
            Stage
            {c.customStages && (
              <span className='rounded-full bg-brand-soft px-2 py-0.5 text-xs font-normal text-brand'>
                Custom for this case
              </span>
            )}
          </Label>
          <Button
            variant='ghost'
            size='sm'
            className='text-neutral-500'
            disabled={stageEdits.customize.isPending}
            onClick={async () => {
              if (editingStages) return setEditingStages(false);
              if (!c.customStages) {
                setError(null);
                try {
                  await stageEdits.customize.mutateAsync();
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : 'Failed to customize stages',
                  );
                  return;
                }
              }
              setEditingStages(true);
            }}
          >
            <ListOrderedIcon />
            {editingStages
              ? 'Done'
              : c.customStages
                ? 'Edit stages'
                : 'Customize stages'}
          </Button>
        </div>
        <CaseStageStepper
          stages={c.stages}
          currentStageId={c.stageId}
          onMove={move}
          disabled={update.isPending}
        />
        <p className='text-xs text-neutral-500'>
          Opened {fmtDate(c.openedAt)} · in this stage since{' '}
          {fmtDate(c.stageChangedAt)}
          {c.closedAt && ` · closed ${fmtDate(c.closedAt)}`}
        </p>
        {editingStages && c.customStages && <CaseStagesEditor c={c} />}
      </section>

      <section className='grid grid-cols-2 gap-4'>
        <div className='flex flex-col gap-1.5'>
          <Label>Owner</Label>
          <Select
            value={c.staffId ? String(c.staffId) : UNASSIGNED}
            onValueChange={(v) =>
              save({ id: c.id, staffId: v === UNASSIGNED ? null : Number(v) })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
              {(staffData?.data ?? []).map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.firstName} {s.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='flex flex-col gap-1.5'>
          <Label>Due date</Label>
          <Input
            type='date'
            defaultValue={toDateInput(c.dueAt)}
            onBlur={(e) => {
              const v = e.target.value;
              if (v !== toDateInput(c.dueAt)) {
                save({
                  id: c.id,
                  dueAt: v ? new Date(`${v}T12:00:00`).toISOString() : null,
                });
              }
            }}
          />
        </div>
        <div className='col-span-2 flex flex-col gap-1.5'>
          <Label>Next step</Label>
          <Input
            value={nextStep}
            onChange={(e) => setNextStep(e.target.value)}
            onBlur={() => {
              if (nextStep.trim() !== (c.nextStep ?? '')) {
                save({ id: c.id, nextStep: nextStep.trim() || null });
              }
            }}
            onKeyDown={(e) =>
              e.key === 'Enter' && (e.target as HTMLInputElement).blur()
            }
            placeholder='What has to happen next?'
          />
        </div>
      </section>

      {error && <p className='text-sm text-red-600'>{error}</p>}

      <section className='flex flex-col gap-2'>
        <h3 className='font-semibold'>Tasks</h3>
        <TasksList caseId={c.id} />
      </section>

      <section className='flex flex-col gap-2'>
        <h3 className='font-semibold'>History</h3>
        <HistoryTab caseId={c.id} />
      </section>

      <div className='flex justify-end border-t pt-4'>
        <Button
          variant='outline'
          className='cursor-pointer text-red-700'
          disabled={remove.isPending}
          onClick={async () => {
            if (
              !confirm(
                'Delete this case? Its tasks and history stay, unlinked.',
              )
            )
              return;
            try {
              await remove.mutateAsync(c.id);
              onClose();
            } catch (e) {
              setError(
                e instanceof Error ? e.message : 'Failed to delete case',
              );
            }
          }}
        >
          <TrashIcon /> Delete case
        </Button>
      </div>
    </div>
  );
}

/** Side sheet with a case's stage stepper, details, tasks and history. */
export function CaseDrawer({
  caseId,
  onOpenChange,
}: {
  caseId: number | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: c, isError, refetch } = useCase(caseId);

  return (
    <Sheet open={caseId !== null} onOpenChange={onOpenChange}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-2xl'>
        <SheetHeader>
          <SheetTitle>{c?.serviceName ?? 'Case'}</SheetTitle>
          <SheetDescription>
            {c ? (c.businessName ?? c.accountName ?? '') : ''}
          </SheetDescription>
        </SheetHeader>
        {isError ? (
          <p className='p-4 text-sm text-neutral-500'>
            Couldn&apos;t load this case.{' '}
            <button
              type='button'
              className='cursor-pointer text-purple hover:underline'
              onClick={() => refetch()}
            >
              Retry
            </button>
          </p>
        ) : !c ? (
          <div className='flex items-center gap-2 p-4 text-sm text-neutral-500'>
            <Loader2 className='size-4 animate-spin' /> Loading case...
          </div>
        ) : (
          <CaseBody key={c.id} c={c} onClose={() => onOpenChange(false)} />
        )}
      </SheetContent>
    </Sheet>
  );
}
