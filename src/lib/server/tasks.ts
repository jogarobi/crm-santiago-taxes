import 'server-only';
import { addDays, addMonths, addWeeks, addYears } from 'date-fns';
import type { Database } from '@/db/db.types';
import type { RecurrenceFreq, Task, TaskRecurrence } from '@/lib/types/task';

type TaskRow = Database['public']['Tables']['Tasks']['Row'];

export const TASK_SELECT =
  '*, Clients(firstName, lastName), Businesses(name, ClientBusiness(clientId)), Staff!tasks_staffid_fkey(firstName, lastName), Cases(Services(name))';

type TaskRowWithJoins = TaskRow & {
  Clients?: { firstName: string; lastName: string } | null;
  Businesses?: {
    name: string;
    ClientBusiness?: { clientId: number }[] | null;
  } | null;
  Staff?: { firstName: string; lastName: string } | null;
  Cases?: { Services: { name: string | null } | null } | null;
};

export const RECURRENCE_FREQS: RecurrenceFreq[] = [
  'daily',
  'weekly',
  'monthly',
  'yearly',
];

export function mapTask(r: TaskRowWithJoins): Task {
  return {
    id: r.id,
    accountId: r.clientId,
    businessId: r.businessId,
    title: r.title,
    details: r.details,
    content: r.content,
    status: r.status as Task['status'],
    assignedTo: r.staffId != null ? String(r.staffId) : null,
    assigneeName: r.Staff
      ? `${r.Staff.firstName} ${r.Staff.lastName}`.trim()
      : null,
    caseId: r.caseId,
    caseServiceName: r.Cases?.Services?.name ?? null,
    dueAt: r.dueAt,
    waitingOn: r.waitingOn,
    recurrence: r.recurrenceFreq
      ? {
          freq: r.recurrenceFreq as RecurrenceFreq,
          interval: r.recurrenceInterval,
        }
      : null,
    parentTaskId: r.parentTaskId,
    completedAt: r.completedAt,
    createdByStaffId: r.createdByStaffId,
    createdAt: r.createdAt,
    createdBy: r.createdBy,
    updatedAt: r.updatedAt,
    updatedBy: r.updatedBy,
    accountName: r.Clients
      ? `${r.Clients.firstName} ${r.Clients.lastName}`
      : null,
    businessName: r.Businesses?.name ?? null,
    // Owning client of the linked business, for the nested profile link.
    businessAccountId: r.Businesses?.ClientBusiness?.[0]?.clientId ?? null,
  };
}

/** The legacy `content` column: title, plus details on the following lines. */
export function contentFrom(title: string, details: string | null): string {
  return details && details.trim() !== title.trim()
    ? `${title}\n\n${details}`
    : title;
}

/** Splits legacy `content` input into title (first line) and details. */
export function splitContent(content: string): {
  title: string;
  details: string | null;
} {
  const trimmed = content.trim();
  const firstLine = trimmed.split('\n')[0].trim().slice(0, 200);
  return {
    title: firstLine || 'Untitled task',
    details: trimmed === firstLine ? null : trimmed,
  };
}

/** Validates recurrence input. Returns undefined when absent, 'invalid' when bad. */
export function parseRecurrence(
  value: unknown,
): TaskRecurrence | null | undefined | 'invalid' {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'object') return 'invalid';
  const { freq, interval } = value as { freq?: unknown; interval?: unknown };
  const n = interval === undefined ? 1 : Number(interval);
  if (!RECURRENCE_FREQS.includes(freq as RecurrenceFreq)) return 'invalid';
  if (!Number.isInteger(n) || n < 1 || n > 365) return 'invalid';
  return { freq: freq as RecurrenceFreq, interval: n };
}

/** Next due date of a recurring task, from its due date (or now). */
export function nextDueDate(from: Date, recurrence: TaskRecurrence): Date {
  const { freq, interval } = recurrence;
  if (freq === 'daily') return addDays(from, interval);
  if (freq === 'weekly') return addWeeks(from, interval);
  if (freq === 'monthly') return addMonths(from, interval);
  return addYears(from, interval);
}
