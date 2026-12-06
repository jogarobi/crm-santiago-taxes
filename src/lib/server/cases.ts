import 'server-only';
import { logHistory } from '@/lib/history';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Case } from '@/lib/types/case';

type SessionLike = { user: { id: string; email: string } };

/** Columns + embeds needed by mapCase. */
export const CASE_SELECT =
  '*, Clients(firstName, lastName), Businesses(name), Services(name), ServiceStages(name, position, isTerminal), Staff(firstName, lastName)';

type CaseRowWithJoins = {
  id: number;
  clientId: number | null;
  businessId: number | null;
  serviceId: number;
  stageId: number;
  staffId: number | null;
  nextStep: string | null;
  dueAt: string | null;
  openedAt: string;
  closedAt: string | null;
  stageChangedAt: string;
  Clients: { firstName: string; lastName: string } | null;
  Businesses: { name: string } | null;
  Services: { name: string | null } | null;
  ServiceStages: { name: string; position: number; isTerminal: boolean } | null;
  Staff: { firstName: string; lastName: string } | null;
};

export function mapCase(r: CaseRowWithJoins, openTasks = 0): Case {
  return {
    id: r.id,
    accountId: r.clientId,
    accountName: r.Clients ? `${r.Clients.firstName} ${r.Clients.lastName}`.trim() : null,
    businessId: r.businessId,
    businessName: r.Businesses?.name ?? null,
    serviceId: r.serviceId,
    serviceName: r.Services?.name ?? null,
    stageId: r.stageId,
    stageName: r.ServiceStages?.name ?? null,
    stagePosition: r.ServiceStages?.position ?? null,
    isTerminalStage: r.ServiceStages?.isTerminal ?? false,
    staffId: r.staffId,
    staffName: r.Staff ? `${r.Staff.firstName} ${r.Staff.lastName}`.trim() : null,
    nextStep: r.nextStep,
    dueAt: r.dueAt,
    openedAt: r.openedAt,
    closedAt: r.closedAt,
    stageChangedAt: r.stageChangedAt,
    openTasks,
  };
}

/** Open task counts for a set of cases. */
export async function openTaskCounts(caseIds: number[]): Promise<Map<number, number>> {
  const counts = new Map<number, number>();
  if (caseIds.length === 0) return counts;
  const { data, error } = await supabaseAdmin
    .from('Tasks')
    .select('caseId')
    .in('caseId', caseIds)
    .neq('status', 'done');
  if (error) throw error;
  for (const t of data ?? []) {
    if (t.caseId !== null) counts.set(t.caseId, (counts.get(t.caseId) ?? 0) + 1);
  }
  return counts;
}

/** History entry for a case event, on the case's client or business. */
export async function logCaseHistory(params: {
  session: SessionLike;
  caseRow: { id: number; clientId: number | null; businessId: number | null };
  title: string;
  body?: string | null;
  /** 'case_stage' marks stage moves (counted on the home screen). */
  entity?: 'case' | 'case_stage';
}) {
  await logHistory({
    session: params.session,
    clientId: params.caseRow.clientId,
    businessId: params.caseRow.businessId,
    caseId: params.caseRow.id,
    category: 'work',
    title: params.title,
    body: params.body ?? null,
    entity: params.entity ?? 'case',
    entityId: params.caseRow.id,
  });
}
