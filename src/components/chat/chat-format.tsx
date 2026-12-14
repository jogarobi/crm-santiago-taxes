'use client';

import { Fragment } from 'react';
import {
  format,
  isSameDay,
  isThisYear,
  isToday,
  isYesterday,
  parseISO,
} from 'date-fns';
import { cn } from '@/lib/utils';
import { fmtDate, fmtDateTime } from '@/lib/dates';
import type { ChatReference } from '@/lib/types/chat';

/** Edit window for your own messages (matches the database rule). */
export const EDIT_WINDOW_MS = 15 * 60 * 1000;

export function canStillEdit(createdAt: string) {
  return Date.now() - parseISO(createdAt).getTime() < EDIT_WINDOW_MS;
}

/** "3:45 PM" today, "Yesterday", "Mon", "Dec 3" or "Dec 3, 2025". */
export function fmtListTime(iso: string | null) {
  if (!iso) return '';
  const d = parseISO(iso);
  if (isToday(d)) return format(d, 'h:mm a');
  if (isYesterday(d)) return 'Yesterday';
  if (Date.now() - d.getTime() < 6 * 24 * 60 * 60 * 1000) return format(d, 'EEE');
  return isThisYear(d) ? format(d, 'MMM d') : format(d, 'MMM d, yyyy');
}

export function fmtMessageTime(iso: string) {
  return format(parseISO(iso), 'h:mm a');
}

/** "Today", "Yesterday" or "Monday, December 3". */
export function fmtDayLabel(iso: string) {
  const d = parseISO(iso);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return isThisYear(d) ? format(d, 'EEEE, MMMM d') : format(d, 'EEEE, MMMM d, yyyy');
}

export function sameDay(a: string, b: string) {
  return isSameDay(parseISO(a), parseISO(b));
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  name,
  group,
  className,
}: {
  name: string;
  group?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        group ? 'bg-neutral-200 text-neutral-700' : 'bg-brand-soft text-brand',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

const URL_PATTERN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/** Plain text with line breaks kept and http(s) addresses made clickable. */
export function MessageText({ text }: { text: string }) {
  const parts = text.split(URL_PATTERN);
  return (
    <span className='whitespace-pre-wrap break-words'>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={part}
            target='_blank'
            rel='noopener noreferrer'
            className='underline underline-offset-2 break-all'
          >
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </span>
  );
}

/** "Note · Maria Lopez · Dec 3", with the date in the device's time zone. */
export function referenceDetail(r: ChatReference) {
  if (!r.at) return r.detail;
  return `${r.detail} · ${r.atHasTime ? fmtDateTime(r.at) : fmtDate(r.at)}`;
}
