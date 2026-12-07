import 'server-only';
import { getCurrentStaff } from '@/lib/auth-utils';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Database } from '@/db/db.types';
import type { HistoryCategory } from '@/lib/types/history';

type ActivityRow = Database['public']['Tables']['Activities']['Row'];

type SessionLike = { user: { id: string; email: string } };

export type HistoryInput = {
  // clientId and businessId may both be null, for example a Square booking
  // whose customer is not in the CRM. Those entries only show in global feeds.
  /** Signed-in user. Fills staffId and createdBy. Omit for system events. */
  session?: SessionLike | null;
  clientId?: number | null;
  businessId?: number | null;
  category: HistoryCategory;
  /** One-line summary shown in the timeline. */
  title: string;
  /** Longer text, such as a note's content. */
  body?: string | null;
  /** Source record this entry points back to, such as 'task' and its id. */
  entity?: string | null;
  entityId?: number | null;
  /** Case this entry belongs to, if any. */
  caseId?: number | null;
  /** Activity type (Call, Walk-in, ...). Only for contact entries. */
  typeId?: number | null;
  /** Explicit staff attribution for events without a session (webhooks). */
  staffId?: number | null;
  /** Overrides createdBy for events without a session. Defaults to 'system'. */
  createdBy?: string;
  occurredAt?: string;
  /** Status log: previous and new stage name or status label. */
  fromStatus?: string | null;
  toStatus?: string | null;
};

/**
 * Inserts a history entry and returns the row. Throws on failure. Use it when
 * the history entry is the record itself (notes, logged contacts).
 *
 * Attribution: staffId comes from the session's Staff row, or from an explicit
 * staffId (for example a Square team member). Entries with neither have
 * staffId = null and are shown as "System".
 */
export async function insertHistory(input: HistoryInput): Promise<ActivityRow> {
  let staffId = input.staffId ?? null;
  if (staffId === null && input.session) {
    staffId = (await getCurrentStaff(input.session))?.id ?? null;
  }

  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from('Activities')
    .insert({
      clientId: input.clientId ?? null,
      businessId: input.businessId ?? null,
      category: input.category,
      title: input.title,
      body: input.body ?? null,
      entity: input.entity ?? null,
      entityId: input.entityId ?? null,
      caseId: input.caseId ?? null,
      typeId: input.typeId ?? null,
      fromStatus: input.fromStatus ?? null,
      toStatus: input.toStatus ?? null,
      staffId,
      createdBy: input.session?.user.id ?? input.createdBy ?? 'system',
      createdAt: now,
      occurredAt: input.occurredAt ?? now,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Records a side-effect history entry (task changed, contact added, ...).
 * Never throws: a failed history write must not fail the user's action.
 * Never pass secrets or full PII (passwords, SSNs) in title or body.
 */
export async function logHistory(input: HistoryInput): Promise<void> {
  try {
    await insertHistory(input);
  } catch (error) {
    console.error(
      'Failed to log history:',
      error instanceof Error ? error.message : 'unknown error'
    );
  }
}

/** Shortens text for a one-line title. */
export function summarize(text: string, max = 80): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
