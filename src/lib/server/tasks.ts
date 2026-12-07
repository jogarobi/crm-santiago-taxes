import 'server-only';
import { addDays, addMonths, addWeeks, addYears } from 'date-fns';
import type { Database } from '@/db/db.types';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { RecurrenceFreq, Task, TaskRecurrence } from '@/lib/types/task';

type TaskRow = Database['public']['Tables']['Tasks']['Row'];

export const TASK_SELECT =
  '*, Clients(firstName, lastName), Businesses(name, ClientBusiness(clientId)), Staff!tasks_staffid_fkey(firstName, lastName), Services!Tasks_serviceId_fkey(name, color), ServiceStages!Tasks_stageId_fkey(name, position, isTerminal)';

type TaskRowWithJoins = TaskRow & {
  Clients?: { firstName: string; lastName: string } | null;
  Businesses?: {
    name: string;
    ClientBusiness?: { clientId: number }[] | null;
  } | null;
  Staff?: { firstName: string; lastName: string } | null;
  Services?: { name: string | null; color: string | null } | null;
  ServiceStages?: {
    name: string;
    position: number;
    isTerminal: boolean;
  } | null;
};

/** Status labels for the status log of general (non-service) items. */
export const STATUS_LABELS: Record<string, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  waiting: 'Waiting',
  done: 'Done',
};

/** The label shown in the status log for a general item's state. */
export function statusLabel(status: string, waitingOn?: string | null) {
  if (status !== 'done' && waitingOn) return STATUS_LABELS.waiting;
  return STATUS_LABELS[status] ?? status;
}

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
    serviceId: r.serviceId,
    serviceName: r.Services?.name ?? null,
    serviceColor: r.Services?.color ?? null,
    stageId: r.stageId,
    stageName: r.ServiceStages?.name ?? null,
    stagePosition: r.ServiceStages?.position ?? null,
    isTerminalStage: r.ServiceStages?.isTerminal ?? false,
    stageChangedAt: r.stageChangedAt,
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

/** Adds sub-item counts (total / done) to each task in the list. */
export async function withSubitemCounts(tasks: Task[]): Promise<Task[]> {
  const ids = tasks.map((t) => t.id);
  if (ids.length === 0) return tasks;
  const { data, error } = await supabaseAdmin
    .from('Tasks')
    .select('parentTaskId, status')
    .in('parentTaskId', ids);
  if (error) throw error;
  const counts = new Map<number, { total: number; done: number }>();
  for (const r of data ?? []) {
    if (r.parentTaskId === null) continue;
    const c = counts.get(r.parentTaskId) ?? { total: 0, done: 0 };
    c.total++;
    if (r.status === 'done') c.done++;
    counts.set(r.parentTaskId, c);
  }
  return tasks.map((t) =>
    counts.has(t.id) ? { ...t, subitems: counts.get(t.id) } : t,
  );
}

/** Errors raised by the work-item functions, as HTTP responses. */
export const STAGE_ERRORS: Record<string, { status: number; message: string }> = {
  NO_STAGES: { status: 400, message: 'This service has no stages yet. Add them on the Services page.' },
  NO_ASSIGNEE: { status: 400, message: 'Pick who this item is assigned to.' },
  TASK_NOT_FOUND: { status: 404, message: 'Work item not found' },
  STAGE_NOT_IN_SERVICE: { status: 400, message: "That stage isn't part of this item's service." },
};
