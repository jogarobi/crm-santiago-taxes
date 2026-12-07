import 'server-only';
import { logHistory } from '@/lib/history';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Case, CaseDetail, ServiceStage } from '@/lib/types/case';

type SessionLike = { user: { id: string; email: string } };

/** Columns + embeds needed by mapCase. */
export const CASE_SELECT =
  '*, Clients(firstName, lastName), Businesses(name), Services(name), ServiceStages!Cases_stageId_fkey(name, position, isTerminal), Staff(firstName, lastName)';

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

const STAGE_COLUMNS = 'id, serviceId, caseId, name, position, isTerminal';

/**
 * The stages each case moves through: its own (customized) stages if it has
 * any, else its service's template stages.
 */
export async function stagesForCases(
  cases: { id: number; serviceId: number }[],
): Promise<Map<number, { stages: ServiceStage[]; custom: boolean }>> {
  const result = new Map<number, { stages: ServiceStage[]; custom: boolean }>();
  if (cases.length === 0) return result;
  const serviceIds = Array.from(new Set(cases.map((c) => c.serviceId)));
  const caseIds = cases.map((c) => c.id);
  const [templates, own] = await Promise.all([
    supabaseAdmin
      .from('ServiceStages')
      .select(STAGE_COLUMNS)
      .in('serviceId', serviceIds)
      .is('caseId', null)
      .order('position', { ascending: true })
      .order('id', { ascending: true }),
    supabaseAdmin
      .from('ServiceStages')
      .select(STAGE_COLUMNS)
      .in('caseId', caseIds)
      .order('position', { ascending: true })
      .order('id', { ascending: true }),
  ]);
  if (templates.error) throw templates.error;
  if (own.error) throw own.error;

  const strip = (s: ServiceStage): ServiceStage => ({
    id: s.id,
    serviceId: s.serviceId,
    name: s.name,
    position: s.position,
    isTerminal: s.isTerminal,
  });
  for (const c of cases) {
    const mine = (own.data ?? []).filter((s) => s.caseId === c.id);
    result.set(
      c.id,
      mine.length > 0
        ? { stages: mine.map(strip), custom: true }
        : {
            stages: (templates.data ?? [])
              .filter((s) => s.serviceId === c.serviceId)
              .map(strip),
            custom: false,
          },
    );
  }
  return result;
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

/** A case with its stages and open task count, as the detail endpoints return it. */
export async function loadCaseDetail(caseId: number): Promise<CaseDetail | null> {
  const { data, error } = await supabaseAdmin
    .from('Cases')
    .select(CASE_SELECT)
    .eq('id', caseId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const [stageSets, counts] = await Promise.all([
    stagesForCases([data]),
    openTaskCounts([caseId]),
  ]);
  const set = stageSets.get(caseId);

  return {
    ...mapCase(data, counts.get(caseId) ?? 0),
    stages: set?.stages ?? [],
    customStages: set?.custom ?? false,
  };
}
