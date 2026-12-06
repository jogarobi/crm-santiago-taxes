import { endOfDay, endOfWeek, isBefore, startOfDay } from 'date-fns';
import type { RecurrenceFreq, Task, TaskRecurrence } from '@/lib/types/task';

export type TaskGroupKey =
  'overdue' | 'today' | 'week' | 'later' | 'none' | 'waiting';

export const TASK_GROUPS: { key: TaskGroupKey; label: string }[] = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'later', label: 'Later' },
  { key: 'none', label: 'No due date' },
  { key: 'waiting', label: 'Waiting on others' },
];

/**
 * Group for an open task. "Waiting on others" wins over dates; weeks start
 * on Monday.
 */
export function taskGroup(task: Task, now = new Date()): TaskGroupKey {
  if (task.waitingOn) return 'waiting';
  if (!task.dueAt) return 'none';
  const due = new Date(task.dueAt);
  if (isBefore(due, startOfDay(now))) return 'overdue';
  if (!isBefore(endOfDay(now), due)) return 'today';
  if (!isBefore(endOfWeek(now, { weekStartsOn: 1 }), due)) return 'week';
  return 'later';
}

export function groupTasks(tasks: Task[], now = new Date()) {
  const groups = new Map<TaskGroupKey, Task[]>(
    TASK_GROUPS.map((g) => [g.key, []]),
  );
  for (const t of tasks) groups.get(taskGroup(t, now))!.push(t);
  return TASK_GROUPS.map((g) => ({ ...g, tasks: groups.get(g.key)! })).filter(
    (g) => g.tasks.length > 0,
  );
}

const FREQ_LABEL: Record<RecurrenceFreq, [string, string]> = {
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
};

export function recurrenceLabel(
  r: TaskRecurrence | null | undefined,
): string | null {
  if (!r) return null;
  const [one, many] = FREQ_LABEL[r.freq];
  return r.interval === 1 ? `Every ${one}` : `Every ${r.interval} ${many}`;
}
