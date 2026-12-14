'use client';

import { useEffect, useRef } from 'react';
import { ClipboardCheckIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { mountInterview } from './interview';
import styles from './interview.module.css';

export function DueDiligenceDialog({
  open,
  onOpenChange,
  client = '',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-h-[90dvh] sm:max-w-3xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="shrink-0 border-b px-4 py-4 pr-10 text-left sm:px-6">
          <div className="flex items-start gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
              <ClipboardCheckIcon className="size-5" aria-hidden />
            </div>
            <div className="space-y-1">
              <DialogTitle>Due diligence interview</DialogTitle>
              <DialogDescription>
                Download the filled PDF before closing. The CRM does not save
                your answers.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        {open && <Interview client={client} />}
      </DialogContent>
    </Dialog>
  );
}

function Interview({ client }: { client: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (root.current) return mountInterview(root.current, client);
  }, [client]);

  return (
    <div ref={root} className={styles.interview}>
      <ol className="steps" aria-label="Interview steps">
        <li data-step="1">
          <b>1.</b> Information
        </li>
        <li data-step="2">
          <b>2.</b> Follow-up questions
        </li>
        <li data-step="3">
          <b>3.</b> Notes &amp; PDF
        </li>
      </ol>
      <div id="interview-scroll" className={styles.scroll}>
        <div id="view" tabIndex={-1} />
      </div>
      <div className={styles.footer}>
        <p id="msg" role="status" />
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            variant="outline"
            data-act="back"
            id="backBtn"
            hidden
          >
            Back
          </Button>
          <Button type="button" data-act="next" id="nextBtn">
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
