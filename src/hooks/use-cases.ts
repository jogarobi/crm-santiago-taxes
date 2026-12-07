import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { taskKeys } from '@/hooks/use-tasks';
import type {
  Case,
  CaseDetail,
  CaseStatusFilter,
  OpenCaseInput,
  UpdateCaseInput,
} from '@/lib/types/case';

export interface CasesParams {
  accountId?: number;
  businessId?: number;
  staffId?: number;
  serviceId?: number;
  status?: CaseStatusFilter;
  /** Open cases with no stage change and no history for the stalled setting. */
  stalled?: boolean;
}

export const caseKeys = {
  all: ['cases'] as const,
  lists: () => [...caseKeys.all, 'list'] as const,
  list: (params: CasesParams) => [...caseKeys.lists(), params] as const,
  detail: (id: number) => [...caseKeys.all, 'detail', id] as const,
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Request failed');
  return body as T;
}

export function useCases(params: CasesParams, options?: { enabled?: boolean }) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) search.set(k, String(v));
  }
  return useQuery({
    queryKey: caseKeys.list(params),
    queryFn: () =>
      request<{ cases: Case[] }>(`/api/cases?${search.toString()}`).then(
        (r) => r.cases,
      ),
    enabled: options?.enabled ?? true,
  });
}

export function useCase(id: number | null) {
  return useQuery({
    queryKey: caseKeys.detail(id ?? 0),
    queryFn: () =>
      request<{ case: CaseDetail }>(`/api/cases/${id}`).then((r) => r.case),
    enabled: !!id,
  });
}

function useInvalidateCaseData() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: caseKeys.all }),
      // Opening or moving a case can create tasks from templates.
      queryClient.invalidateQueries({ queryKey: taskKeys.all }),
    ]);
}

export function useOpenCase() {
  const invalidate = useInvalidateCaseData();
  return useMutation({
    mutationFn: (input: OpenCaseInput) =>
      request<{ case: Case; tasksCreated: number }>('/api/cases', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  });
}

export function useUpdateCase() {
  const invalidate = useInvalidateCaseData();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateCaseInput & { id: number }) =>
      request<{ case: CaseDetail }>(`/api/cases/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  });
}

export function useDeleteCase() {
  const invalidate = useInvalidateCaseData();
  return useMutation({
    mutationFn: (id: number) =>
      request(`/api/cases/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

/**
 * Edits to one case's own stages. The first edit (or `customize`) copies the
 * service's stages onto the case; `reset` puts it back on the service's.
 */
export function useCaseStageMutations(caseId: number) {
  const invalidate = useInvalidateCaseData();
  const base = `/api/cases/${caseId}/stages`;
  const send = (url: string, method: string, body?: unknown) =>
    request<{ case: CaseDetail }>(url, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const opts = { onSuccess: invalidate };

  return {
    customize: useMutation({
      mutationFn: () => send(base, 'POST', { customize: true }),
      ...opts,
    }),
    addStage: useMutation({
      mutationFn: (input: { name: string; isTerminal?: boolean }) =>
        send(base, 'POST', input),
      ...opts,
    }),
    updateStage: useMutation({
      mutationFn: ({
        id,
        ...input
      }: {
        id: number;
        name?: string;
        isTerminal?: boolean;
      }) => send(`${base}/${id}`, 'PATCH', input),
      ...opts,
    }),
    deleteStage: useMutation({
      mutationFn: (id: number) => send(`${base}/${id}`, 'DELETE'),
      ...opts,
    }),
    reorderStages: useMutation({
      mutationFn: (order: number[]) => send(base, 'PUT', { order }),
      ...opts,
    }),
    reset: useMutation({
      mutationFn: () => send(base, 'DELETE'),
      ...opts,
    }),
  };
}
