'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarPlusIcon,
  CreditCardIcon,
  ClipboardCheckIcon,
  MessageSquarePlusIcon,
  UserPlusIcon,
} from 'lucide-react';
import { DueDiligenceDialog } from '@/components/due-diligence/DueDiligenceDialog';
import { Card, IconBadge, type Tone } from '@/components/home/ui';

function Action({
  icon,
  tone,
  label,
  onClick,
  href,
  className: extraClassName,
}: {
  icon: React.ReactNode;
  tone: Tone;
  label: string;
  onClick?: () => void;
  href?: string;
  className?: string;
}) {
  const className = `flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm font-medium text-neutral-700 transition-all hover:-translate-y-px hover:border-purple/40 hover:shadow-sm ${extraClassName ?? 'flex-col'}`;
  const body = (
    <>
      <IconBadge tone={tone}>{icon}</IconBadge>
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <button type='button' onClick={onClick} className={className}>
      {body}
    </button>
  );
}

export function QuickActions({
  onNewClient,
  onBook,
  onLogContact,
}: {
  onNewClient: () => void;
  onBook: () => void;
  onLogContact: () => void;
}) {
  const [interviewOpen, setInterviewOpen] = useState(false);

  return (
    <Card className='flex flex-col gap-3'>
      <DueDiligenceDialog open={interviewOpen} onOpenChange={setInterviewOpen} />
      <h2 className='font-semibold text-neutral-900'>Quick actions</h2>
      <div className='grid grid-cols-2 gap-2.5'>
        <Action
          tone='purple'
          icon={<UserPlusIcon size={16} />}
          label='Client'
          onClick={onNewClient}
        />
        <Action
          tone='blue'
          icon={<CalendarPlusIcon size={16} />}
          label='Appointment'
          onClick={onBook}
        />
        <Action
          tone='amber'
          icon={<MessageSquarePlusIcon size={16} />}
          label='Log touchpoint'
          onClick={onLogContact}
        />
        <Action
          tone='green'
          icon={<CreditCardIcon size={16} />}
          label='Payments'
          href='/payments'
        />
        <Action
          tone='purple'
          icon={<ClipboardCheckIcon size={16} />}
          label='Due diligence interview'
          className='col-span-2 flex-row justify-center'
          onClick={() => setInterviewOpen(true)}
        />
      </div>
      <p className='text-center text-xs text-neutral-400'>
        Press{' '}
        <kbd className='rounded border bg-neutral-50 px-1 font-mono'>
          Ctrl K
        </kbd>{' '}
        to find anyone
      </p>
    </Card>
  );
}
