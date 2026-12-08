'use client';

import {
  AlertTriangleIcon,
  CheckIcon,
  CircleDashedIcon,
  CircleDotIcon,
  ClockIcon,
  LoaderIcon,
  MessageCircleIcon,
  RotateCcwIcon,
  UserXIcon,
  XIcon,
  type LucideIcon,
  HourglassIcon,
  LayersIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Tone = 'good' | 'warning' | 'critical' | 'info' | 'progress' | 'neutral';

/** Status colors are reserved for state; they always come with an icon and a label. */
const TONE: Record<Tone, string> = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  warning: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  critical: 'bg-rose-50 text-rose-700 ring-rose-600/15',
  info: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  progress: 'bg-purple/10 text-purple ring-purple/20',
  neutral: 'bg-neutral-100 text-neutral-600 ring-neutral-500/10',
};

type Spec = { label: string; tone: Tone; icon: LucideIcon };

const TASK: Record<string, Spec> = {
  todo: { label: 'To do', tone: 'neutral', icon: CircleDashedIcon },
  in_progress: { label: 'In progress', tone: 'info', icon: LoaderIcon },
  waiting: { label: 'Waiting', tone: 'warning', icon: HourglassIcon },
  done: { label: 'Done', tone: 'good', icon: CheckIcon },
  delayed: { label: 'Delayed', tone: 'warning', icon: ClockIcon },
  abandoned: { label: 'Abandoned', tone: 'neutral', icon: XIcon },
};

const APPOINTMENT: Record<string, Spec> = {
  ACCEPTED: { label: 'Confirmed', tone: 'good', icon: CheckIcon },
  PENDING: { label: 'Unconfirmed', tone: 'warning', icon: ClockIcon },
  CANCELLED_BY_CUSTOMER: { label: 'Cancelled', tone: 'neutral', icon: XIcon },
  CANCELLED_BY_SELLER: { label: 'Cancelled', tone: 'neutral', icon: XIcon },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: XIcon },
  DECLINED: { label: 'Declined', tone: 'critical', icon: XIcon },
  NO_SHOW: { label: 'No-show', tone: 'critical', icon: UserXIcon },
};

const PAYMENT: Record<string, Spec> = {
  COMPLETED: { label: 'Completed', tone: 'good', icon: CheckIcon },
  APPROVED: { label: 'Pending', tone: 'info', icon: ClockIcon },
  PENDING: { label: 'Pending', tone: 'info', icon: ClockIcon },
  FAILED: { label: 'Failed', tone: 'critical', icon: AlertTriangleIcon },
  CANCELED: { label: 'Canceled', tone: 'neutral', icon: XIcon },
};

const VISIT: Record<string, Spec> = {
  finished: { label: 'Finished', tone: 'good', icon: CheckIcon },
  appointment: { label: 'Appointment', tone: 'info', icon: ClockIcon },
  contact: { label: 'Contact', tone: 'neutral', icon: MessageCircleIcon },
};

const humanize = (s: string) =>
  s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/_/g, ' ');

export type StatusBadgeProps =
  | { kind: 'task'; status: string }
  | { kind: 'appointment'; status: string }
  | { kind: 'payment'; status: string; refunded?: boolean }
  /** An open service item shows its stage name; a finished one shows Done. */
  | { kind: 'case'; stage: string | null; closed: boolean }
  | { kind: 'visit'; status: 'finished' | 'appointment' | 'contact' };

function spec(p: StatusBadgeProps): Spec {
  switch (p.kind) {
    case 'task':
      return (
        TASK[p.status] ?? {
          label: humanize(p.status),
          tone: 'neutral',
          icon: CircleDotIcon,
        }
      );
    case 'appointment':
      return (
        APPOINTMENT[p.status] ?? {
          label: humanize(p.status),
          tone: 'neutral',
          icon: CircleDotIcon,
        }
      );
    case 'payment':
      if (p.status === 'COMPLETED' && p.refunded) {
        return { label: 'Refunded', tone: 'warning', icon: RotateCcwIcon };
      }
      return (
        PAYMENT[p.status] ?? {
          label: humanize(p.status),
          tone: 'neutral',
          icon: CircleDotIcon,
        }
      );
    case 'case':
      if (p.closed) return { label: 'Done', tone: 'good', icon: CheckIcon };
      return {
        label: p.stage ?? 'Open',
        tone: /wait|doc|pend/i.test(p.stage ?? '') ? 'warning' : 'progress',
        icon: /wait|doc|pend/i.test(p.stage ?? '') ? ClockIcon : CircleDotIcon,
      };
    case 'visit':
      return VISIT[p.status];
  }
}

const ICON_TONE: Record<Tone, string> = {
  good: 'text-emerald-600',
  warning: 'text-amber-600',
  critical: 'text-rose-600',
  info: 'text-sky-600',
  progress: 'text-purple',
  neutral: 'text-neutral-500',
};

/**
 * Just the icon of a task status, in its status color. For menus and filters
 * where the badge would be too heavy. "open" and "all" are filter values.
 */
export function TaskStatusIcon({
  status,
  stage,
  className,
}: {
  /** A task status, a filter value ("open", "all"), or "stage". */
  status: string;
  /** With status "stage": the stage name, styled like the stage badge. */
  stage?: string;
  className?: string;
}) {
  const s =
    status === 'open'
      ? { tone: 'progress' as const, icon: CircleDotIcon }
      : status === 'all'
        ? { tone: 'neutral' as const, icon: LayersIcon }
        : status === 'stage'
          ? spec({ kind: 'case', stage: stage ?? null, closed: false })
          : spec({ kind: 'task', status });
  const Icon = s.icon;
  return (
    <Icon
      aria-hidden
      strokeWidth={2.25}
      className={cn('size-4 shrink-0', ICON_TONE[s.tone], className)}
    />
  );
}

/** One status label, color and icon per state, everywhere in the app. */
export function StatusBadge(props: StatusBadgeProps & { className?: string }) {
  const { label, tone, icon: Icon } = spec(props);
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        TONE[tone],
        props.className,
      )}
    >
      <Icon className='size-3 shrink-0' strokeWidth={2.5} />
      <span className='min-w-0 truncate'>{label}</span>
    </span>
  );
}
