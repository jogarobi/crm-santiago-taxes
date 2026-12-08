'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ServiceStage } from '@/lib/types/service-stage';

export const STAGE_COMMENT_MAX = 1000;

/**
 * Confirms a stage move and takes an optional comment, which is saved with
 * the status log entry. Open it by passing the target stage; null closes it.
 */
export function MoveStageDialog({
  stage,
  from,
  pending,
  onCancel,
  onMove,
}: {
  stage: ServiceStage | null;
  from?: string | null;
  pending?: boolean;
  onCancel: () => void;
  onMove: (stage: ServiceStage, comment: string) => void;
}) {
  const id = useId();
  const [comment, setComment] = useState('');

  return (
    <Dialog
      open={stage !== null}
      onOpenChange={(open) => {
        if (!open) {
          setComment('');
          onCancel();
        }
      }}
    >
      <DialogContent className='sm:max-w-md'>
        {stage && (
          <form
            className='flex flex-col gap-4'
            onSubmit={(e) => {
              e.preventDefault();
              onMove(stage, comment.trim());
              setComment('');
            }}
          >
            <DialogHeader>
              <DialogTitle>Move to {stage.name}</DialogTitle>
              <DialogDescription>
                {from ? `From ${from}. ` : ''}
                {stage.isTerminal ? 'This finishes the item.' : null}
              </DialogDescription>
            </DialogHeader>
            <div className='flex flex-col gap-1.5'>
              <Label htmlFor={`${id}-comment`}>
                Comment <span className='text-neutral-500'>(optional)</span>
              </Label>
              <Textarea
                id={`${id}-comment`}
                autoFocus
                rows={3}
                maxLength={STAGE_COMMENT_MAX}
                placeholder='What happened, or what is next?'
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
            </div>
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  setComment('');
                  onCancel();
                }}
              >
                Cancel
              </Button>
              <Button type='submit' disabled={pending}>
                Move
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
