'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarClockIcon,
  CheckIcon,
  CreditCardIcon,
  LayoutDashboardIcon,
  SearchIcon,
  SparklesIcon,
  UserRoundIcon,
  XIcon,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, IconBadge, type Tone } from '@/components/home/ui';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

/** Bump for each release so everyone sees the card again. */
const RELEASE = 'dec-2026-profiles';
const RELEASE_LABEL = 'December update';
const HIDDEN_KEY = `whatsNew.${RELEASE}`;

/** Fired by "What's new" links to open the tour; `detail` is a step index. */
export const OPEN_WHATS_NEW_EVENT = 'open-whats-new';

export function openWhatsNew(step = 0) {
  window.dispatchEvent(new CustomEvent(OPEN_WHATS_NEW_EVENT, { detail: step }));
}

function WorkStepper() {
  const stages = ['Documents', 'Prep', 'Review', 'Filed'];
  const current = 2;
  return (
    <ol className='flex flex-wrap items-center gap-1' aria-hidden>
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

function WhereThingsStandPreview() {
  return (
    <div className='flex flex-col gap-2 text-sm' aria-hidden>
      <div className='flex items-center justify-between gap-2'>
        <span className='flex items-center gap-2 font-semibold'>
          <span className='size-2 rounded-full bg-purple' />
          IRS notice CP05A · 2025
        </span>
        <StatusBadge kind='case' stage='Waiting on IRS' closed={false} />
      </div>
      <div className='flex gap-1'>
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              'h-1.5 flex-1 rounded-full',
              i < 3 ? 'bg-purple' : 'bg-neutral-200',
            )}
          />
        ))}
      </div>
      <p className='flex items-center gap-1.5 rounded-lg bg-neutral-50 px-2.5 py-1.5 text-xs text-neutral-700'>
        <ArrowRightIcon size={12} /> Check IRS status on Dec 18
      </p>
    </div>
  );
}

function TimelinePreview() {
  const rows = [
    {
      time: '10:00 AM',
      icon: <CalendarClockIcon size={13} />,
      cls: 'bg-indigo-50 text-indigo-600',
      text: 'Appointment: Tax preparation',
    },
    {
      time: '10:49 AM',
      icon: <CheckIcon size={13} />,
      cls: 'bg-emerald-50 text-emerald-600',
      text: 'Task completed: Request W-2s',
    },
  ];
  return (
    <ul className='flex flex-col gap-2 text-sm' aria-hidden>
      {rows.map((r) => (
        <li key={r.time} className='flex items-center gap-2.5'>
          <span className='w-16 text-xs text-neutral-500 tabular-nums'>
            {r.time}
          </span>
          <span
            className={cn(
              'flex size-6 items-center justify-center rounded-full',
              r.cls,
            )}
          >
            {r.icon}
          </span>
          {r.text}
        </li>
      ))}
    </ul>
  );
}

type Highlight = {
  title: string;
  /** One line for the Home card. */
  summary: string;
  /** What changed, for the tour. */
  details: string[];
  icon: React.ReactNode;
  tone: Tone;
  href: string;
  cta: string;
  visual?: React.ReactNode;
};

const HIGHLIGHTS: Highlight[] = [
  {
    title: 'Client and business profiles, simplified',
    summary: 'Four tabs, with what needs attention up front.',
    details: [
      'Profiles now have four tabs: Overview, History, Work and Logins. Businesses, relationships, appointments and payments moved into them.',
      'The top card holds everything about the person: phones, email, address, date of birth and SSN. Missing info shows in grey, and “+2” opens all phones and emails.',
      'Overview opens with their open work and recent activity. Services, businesses and relationships sit on the side.',
      'History has one “Show” menu (work, notes, touchpoints, appointments, payments), upcoming appointments pinned at the top, and a client’s business activity included.',
      'Business profiles follow the same layout, with a People card for the owner and linked clients.',
    ],
    icon: <UserRoundIcon size={16} />,
    tone: 'blue',
    href: '/clients',
    cta: 'Open Clients',
    visual: <WhereThingsStandPreview />,
  },
  {
    title: 'Tasks and cases are now Work',
    summary: 'One list for everything, with stages and statuses.',
    details: [
      '“Tasks” is now “Work” in the sidebar. Your existing tasks are all still there, as you left them.',
      'Link an item to a service (tax return, bookkeeping…) and it moves through that service’s stages. The last stage finishes it.',
      'Other items use To do, In progress, Waiting or Done. Click the badge in the list to change it.',
      'Stages can add sub-items automatically, and every status change is logged with who and when.',
    ],
    icon: <BriefcaseIcon size={16} />,
    tone: 'purple',
    href: '/tasks',
    cta: 'Open Work',
    visual: (
      <div className='flex flex-col gap-3'>
        <WorkStepper />
        <StatusPreview />
      </div>
    ),
  },
  {
    title: 'Your day in one list',
    summary: 'Appointments and activity together on Home.',
    details: [
      'Home shows the day’s appointments and everything the office logged (calls, notes, work, payments) in one list.',
      'Switch between All, Appointments and Activity. Week, Month and Year views include activity too.',
      'Each icon tells you what happened, and every row is clickable: it opens the work item, the note or the client.',
    ],
    icon: <LayoutDashboardIcon size={16} />,
    tone: 'green',
    href: '/',
    cta: 'Back to Home',
    visual: <TimelinePreview />,
  },
  {
    title: 'Square customers, linked',
    summary: 'Payments and appointments match the right client.',
    details: [
      'Clients are linked to their Square customer by phone or email, so their payments and appointments show on their profile.',
      'A client without one gets a “Create in Square” link under Last payment.',
      'Payments from a business can be linked to an existing business, or used to create a new one, from the Payments page.',
      'Owners can review uncertain matches in Settings → Square customers.',
    ],
    icon: <CreditCardIcon size={16} />,
    tone: 'green',
    href: '/payments',
    cta: 'Open Payments',
  },
  {
    title: 'Real open times when booking',
    summary: 'Booking shows only times that are free in Square.',
    details: [
      'The booking dialog lists the times that are actually open for the chosen service and team member.',
      'On the Calendar, pick a service to highlight its open slots in day and week view.',
    ],
    icon: <CalendarClockIcon size={16} />,
    tone: 'amber',
    href: '/appointments',
    cta: 'Open Calendar',
  },
  {
    title: 'Smarter search',
    summary: 'Search with several words, in any order.',
    details: [
      'Press Ctrl+K (⌘K on Mac) and type a first and last name in any order, a phone number, an email, or the last 4 of an SSN.',
      'Every word has to match, so “maria lopez” finds Maria Lopez and skips other Marias.',
    ],
    icon: <SearchIcon size={16} />,
    tone: 'rose',
    href: '/',
    cta: 'Got it',
  },
];

async function markHidden() {
  localStorage.setItem(HIDDEN_KEY, 'hidden');
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  const current = data.user?.user_metadata?.whatsNew ?? {};
  await supabase.auth
    .updateUser({ data: { whatsNew: { ...current, [RELEASE]: 'hidden' } } })
    .catch(() => undefined);
}

/**
 * Home card listing this release's major changes. Each tile opens the tour at
 * that change. Hiding it is remembered per person (user metadata, a UI
 * preference only), falling back to this browser.
 */
export function WhatsNewCard() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(HIDDEN_KEY) === 'hidden') return;
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (data.user?.user_metadata?.whatsNew?.[RELEASE] === 'hidden') {
          localStorage.setItem(HIDDEN_KEY, 'hidden');
        } else if (data.user) {
          setVisible(true);
        }
      });
  }, []);

  if (!visible) return null;

  return (
    <Card className='flex flex-col gap-4'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex items-start gap-3'>
          <IconBadge tone='purple'>
            <SparklesIcon size={16} />
          </IconBadge>
          <div>
            <h2 className='text-base font-semibold text-neutral-900'>
              What&apos;s new in the CRM
            </h2>
            <p className='text-sm text-neutral-500'>
              {RELEASE_LABEL} · {HIGHLIGHTS.length} changes worth knowing
            </p>
          </div>
        </div>
        <div className='flex shrink-0 items-center gap-1'>
          <Button
            size='sm'
            className='cursor-pointer'
            onClick={() => openWhatsNew(0)}
          >
            Take the tour
          </Button>
          <Button
            variant='ghost'
            size='icon'
            className='cursor-pointer text-neutral-500'
            aria-label="Hide what's new"
            title='Hide'
            onClick={() => {
              setVisible(false);
              markHidden();
            }}
          >
            <XIcon />
          </Button>
        </div>
      </div>

      <ul className='grid gap-2 sm:grid-cols-2 xl:grid-cols-3'>
        {HIGHLIGHTS.map((h, i) => (
          <li key={h.title}>
            <button
              type='button'
              onClick={() => openWhatsNew(i)}
              className='group flex h-full w-full cursor-pointer items-start gap-3 rounded-xl border border-neutral-200/80 p-3 text-left transition-colors hover:border-brand/40 hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none'
            >
              <IconBadge tone={h.tone} size='sm'>
                {h.icon}
              </IconBadge>
              <span className='min-w-0 flex-1'>
                <span className='block text-sm font-medium text-neutral-900'>
                  {h.title}
                </span>
                <span className='block text-xs text-neutral-500'>
                  {h.summary}
                </span>
              </span>
              <ArrowRightIcon
                size={14}
                className='mt-1 shrink-0 text-neutral-300 transition-colors group-hover:text-purple'
              />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Step-by-step tour of this release, opened with `openWhatsNew(step)`. */
export function WhatsNewTour() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const show = (e: Event) => {
      const detail = (e as CustomEvent<number | undefined>).detail;
      setStep(
        typeof detail === 'number'
          ? Math.min(Math.max(detail, 0), HIGHLIGHTS.length - 1)
          : 0,
      );
      setOpen(true);
    };
    window.addEventListener(OPEN_WHATS_NEW_EVENT, show);
    return () => window.removeEventListener(OPEN_WHATS_NEW_EVENT, show);
  }, []);

  const h = HIGHLIGHTS[step];
  const last = step === HIGHLIGHTS.length - 1;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className='max-w-lg'>
        <DialogHeader>
          <p className='text-xs font-medium tracking-wide text-purple uppercase'>
            What&apos;s new · {step + 1} of {HIGHLIGHTS.length}
          </p>
          <div className='flex items-center gap-3'>
            <IconBadge tone={h.tone}>{h.icon}</IconBadge>
            <DialogTitle className='text-xl'>{h.title}</DialogTitle>
          </div>
          <DialogDescription className='sr-only'>{h.summary}</DialogDescription>
        </DialogHeader>

        <ul className='flex flex-col gap-2 text-[15px] leading-relaxed text-neutral-700'>
          {h.details.map((d) => (
            <li key={d} className='flex gap-2'>
              <CheckIcon
                size={15}
                className='mt-1 shrink-0 text-purple'
                aria-hidden
              />
              <span>{d}</span>
            </li>
          ))}
        </ul>

        {h.visual && (
          <div className='rounded-xl border bg-white p-3'>{h.visual}</div>
        )}

        <div className='flex flex-wrap items-center justify-between gap-3 pt-2'>
          <div className='flex gap-1.5'>
            {HIGHLIGHTS.map((x, i) => (
              <button
                key={x.title}
                type='button'
                aria-label={`Step ${i + 1}: ${x.title}`}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
                className={cn(
                  'size-2 cursor-pointer rounded-full transition-colors',
                  i === step
                    ? 'bg-purple'
                    : 'bg-neutral-200 hover:bg-neutral-300',
                )}
              />
            ))}
          </div>
          <div className='flex gap-2'>
            {h.href !== '/' && (
              <Button variant='outline' asChild>
                <Link href={h.href} onClick={() => setOpen(false)}>
                  {h.cta}
                </Link>
              </Button>
            )}
            {step > 0 && (
              <Button variant='ghost' onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            {last ? (
              <Button onClick={() => setOpen(false)}>Done</Button>
            ) : (
              <Button onClick={() => setStep((s) => s + 1)}>Next</Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
