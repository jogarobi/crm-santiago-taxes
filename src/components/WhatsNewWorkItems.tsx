'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRightIcon, CheckIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

const SEEN_KEY = 'whatsNew.workItems';
/** Fired by "What's new" links to reopen the walkthrough. */
export const OPEN_WHATS_NEW_EVENT = 'open-whats-new-work-items';

function Stepper({ current }: { current: number }) {
  const stages = ['Documents', 'Prep', 'Review', 'Filed'];
  return (
    <ol className='flex items-center gap-1' aria-hidden>
      {stages.map((name, i) => (
        <li key={name} className='flex items-center gap-1'>
          {i > 0 && (
            <span
              className={cn(
                'h-px w-3',
                i <= current ? 'bg-purple' : 'bg-neutral-200',
              )}
            />
          )}
          <span
            className={cn(
              'flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs',
              i === current && 'border-purple bg-purple text-white',
              i < current && 'border-purple/40 bg-purple/5 text-purple',
              i > current && 'bg-white text-neutral-500',
            )}
          >
            {i < current && <CheckIcon size={11} />}
            {name}
          </span>
        </li>
      ))}
    </ol>
  );
}

function StatusPreview() {
  return (
    <div className='flex flex-wrap gap-2' aria-hidden>
      <StatusBadge kind='task' status='todo' />
      <StatusBadge kind='task' status='in_progress' />
      <StatusBadge kind='task' status='waiting' />
      <StatusBadge kind='task' status='done' />
      <StatusBadge kind='case' stage='Review' closed={false} />
    </div>
  );
}

const STEPS: {
  title: string;
  body: string;
  visual?: React.ReactNode;
}[] = [
  {
    title: 'Tasks and cases are now work items',
    body: 'Everything you work on lives in one list called Work. Your existing tasks are all still there, exactly as you left them.',
  },
  {
    title: 'Service work moves through stages',
    body: 'Link a work item to a service, like a tax return or bookkeeping, and it follows that service’s stages. Click a stage to move it; the last stage finishes it.',
    visual: <Stepper current={2} />,
  },
  {
    title: 'Statuses are back',
    body: 'Every item in the list shows its status: To do, In progress, Waiting or Done, or its stage for service work. Click the badge to change it.',
    visual: <StatusPreview />,
  },
  {
    title: 'Sub-items and a status log',
    body: 'Stages can add sub-items automatically, each with its own assignee and due date. Every status change is logged with who made it and when.',
    visual: (
      <p className='flex items-center gap-1.5 text-sm' aria-hidden>
        <span className='text-neutral-500'>Prep</span>
        <ArrowRightIcon size={13} className='text-neutral-400' />
        <span className='font-medium'>Review</span>
        <span className='text-xs text-neutral-500'>· Dec 8, 9:10 AM · Ana</span>
      </p>
    ),
  },
  {
    title: 'Where to find it',
    body: 'Work is in the sidebar (it used to be Tasks). Each client and business shows a stage strip at the top of their page, so you can see where their work stands at a glance.',
  },
];

/**
 * One-time walkthrough of work items, shown to each person once. "Got it"
 * stores that in the user's own metadata (a UI preference, never used for
 * permissions), falling back to this browser.
 */
export function WhatsNewWorkItems() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const reopen = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_WHATS_NEW_EVENT, reopen);

    if (localStorage.getItem(SEEN_KEY) !== 'seen') {
      createClient()
        .auth.getUser()
        .then(({ data }) => {
          const seen = data.user?.user_metadata?.whatsNew?.workItems === 'seen';
          if (seen) localStorage.setItem(SEEN_KEY, 'seen');
          else if (data.user) setOpen(true);
        });
    }
    return () => window.removeEventListener(OPEN_WHATS_NEW_EVENT, reopen);
  }, []);

  const finish = async () => {
    setOpen(false);
    localStorage.setItem(SEEN_KEY, 'seen');
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    const current = data.user?.user_metadata?.whatsNew ?? {};
    await supabase.auth
      .updateUser({ data: { whatsNew: { ...current, workItems: 'seen' } } })
      .catch(() => undefined);
  };

  const last = step === STEPS.length - 1;
  const current = STEPS[step];

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : finish())}>
      <DialogContent className='max-w-md'>
        <DialogHeader>
          <p className='text-xs font-medium tracking-wide text-purple uppercase'>
            What&apos;s new · {step + 1} of {STEPS.length}
          </p>
          <DialogTitle className='text-xl'>{current.title}</DialogTitle>
          <DialogDescription className='text-[15px] leading-relaxed text-neutral-600'>
            {current.body}
          </DialogDescription>
        </DialogHeader>

        {current.visual && (
          <div className='rounded-xl border bg-white p-3'>{current.visual}</div>
        )}

        <div className='flex items-center justify-between gap-3 pt-2'>
          <div className='flex gap-1.5' aria-hidden>
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={cn(
                  'size-1.5 rounded-full',
                  i === step ? 'bg-purple' : 'bg-neutral-200',
                )}
              />
            ))}
          </div>
          <div className='flex gap-2'>
            {step === 0 ? (
              <Button variant='ghost' onClick={finish}>
                Skip
              </Button>
            ) : (
              <Button variant='ghost' onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            {last ? (
              <>
                <Button
                  variant='outline'
                  onClick={async () => {
                    await finish();
                    router.push('/tasks');
                  }}
                >
                  Open Work
                </Button>
                <Button onClick={finish}>Got it</Button>
              </>
            ) : (
              <Button onClick={() => setStep((s) => s + 1)}>Next</Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
