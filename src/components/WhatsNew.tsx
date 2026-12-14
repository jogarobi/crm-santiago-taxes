'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  AtSignIcon,
  BellIcon,
  CheckCheckIcon,
  CheckIcon,
  MessageCircleIcon,
  MessageSquareShareIcon,
  PanelBottomOpenIcon,
  SparklesIcon,
  UserIcon,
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
import { Card, IconBadge, type Tone } from '@/components/home/ui';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

/** Bump for each release so everyone sees the card again. */
const RELEASE = 'dec-2026-chat';
const RELEASE_LABEL = 'Team chat';
const HIDDEN_KEY = `whatsNew.${RELEASE}`;

/** Fired by "What's new" links to open the tour; `detail` is a step index. */
export const OPEN_WHATS_NEW_EVENT = 'open-whats-new';

export function openWhatsNew(step = 0) {
  window.dispatchEvent(new CustomEvent(OPEN_WHATS_NEW_EVENT, { detail: step }));
}

function ChatPreview() {
  return (
    <div className='flex flex-col gap-2 text-sm' aria-hidden>
      <div className='flex flex-col items-start'>
        <span className='px-1 pb-0.5 text-xs font-medium text-neutral-500'>
          Ana
        </span>
        <p className='max-w-[85%] rounded-2xl rounded-bl-md bg-neutral-100 px-3 py-2'>
          <span className='rounded px-0.5 font-semibold text-brand'>@Luis</span>{' '}
          can you check{' '}
          <span className='inline-flex items-baseline gap-1 rounded bg-white px-1 font-medium text-brand ring-1 ring-neutral-200'>
            <UserIcon size={12} className='self-center' />
            Maria Lopez
          </span>{' '}
          before Friday?
        </p>
      </div>
      <div className='flex flex-col items-end'>
        <p className='max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3 py-2 text-brand-foreground'>
          On it. Her W-2 came in this morning.
        </p>
        <span className='flex items-center gap-1 pt-0.5 text-[11px] text-neutral-500'>
          <CheckCheckIcon size={13} /> Seen
        </span>
      </div>
    </div>
  );
}

function ReferencePreview() {
  const kinds = ['Clients', 'Businesses', 'Work items', 'Notes', 'Touchpoints', 'Appointments'];
  return (
    <div className='flex flex-wrap gap-1.5' aria-hidden>
      {kinds.map((k, i) => (
        <span
          key={k}
          className={cn(
            'rounded-full border px-2.5 py-0.5 text-xs',
            i === 0 ? 'border-brand bg-brand text-brand-foreground' : 'bg-white text-neutral-600',
          )}
        >
          {k}
        </span>
      ))}
    </div>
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
    title: 'Team chat',
    summary: 'Message a teammate, or a group, inside the CRM.',
    details: [
      'Open Messages in the sidebar to chat with one person or start a group. Anyone in a group can add or remove people, rename it, or leave.',
      'You see “Seen” under your latest message once it’s been read, and you can edit a message for 15 minutes or delete it any time.',
      'Chats are private to the people in them; owners can’t read chats they’re not in. Messages older than 4 months are deleted.',
    ],
    icon: <MessageCircleIcon size={16} />,
    tone: 'purple',
    href: '/chat',
    cta: 'Open Messages',
    visual: <ChatPreview />,
  },
  {
    title: 'Chat from any page',
    summary: 'The chat button opens your conversations wherever you are.',
    details: [
      'The round button at the bottom right opens a chat panel without leaving the page. On a phone it opens full screen.',
      'Unread messages show on that button and next to Messages in the sidebar.',
      'The panel remembers which conversation you had open.',
    ],
    icon: <PanelBottomOpenIcon size={16} />,
    tone: 'blue',
    href: '/',
    cta: 'Got it',
  },
  {
    title: 'Mention people and records with @',
    summary: 'Type @ to mention a teammate or point to a client, note or work item.',
    details: [
      'Type @ and a name to mention someone in the conversation. When you send it they’re notified, even if they muted the conversation.',
      'Type @ and a client or business to reference them, or open one to pick their work items, notes, touchpoints or upcoming appointments. Work items can be found by title too.',
      'References show as links in the message: click one to open the record.',
    ],
    icon: <AtSignIcon size={16} />,
    tone: 'green',
    href: '/chat',
    cta: 'Open Messages',
  },
  {
    title: 'Share records in chat',
    summary: 'Attach any record, or share it from where you are.',
    details: [
      'The paperclip attaches records to a message: choose Clients, Businesses, Work items, Notes, Touchpoints or Appointments, then search.',
      '“Share in chat” on a client, business, note, touchpoint, work item or appointment sends it to a conversation with an optional message.',
      'On the Staff page, “Message” opens your chat with that person.',
    ],
    icon: <MessageSquareShareIcon size={16} />,
    tone: 'amber',
    href: '/chat',
    cta: 'Open Messages',
    visual: <ReferencePreview />,
  },
  {
    title: 'Notifications',
    summary: 'Know when a message arrives, and mute what you don’t need.',
    details: [
      'A message pops up in the corner when it arrives in a chat you don’t have open.',
      'Turn on the bell in Messages to also get desktop notifications when the CRM is in the background. They show who wrote, never the message.',
      'Mute a busy conversation from its menu: it stops notifying you unless someone @mentions you.',
    ],
    icon: <BellIcon size={16} />,
    tone: 'rose',
    href: '/chat',
    cta: 'Open Messages',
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
