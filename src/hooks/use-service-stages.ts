import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ServiceStage, ServiceTaskTemplate } from '@/lib/types/service-stage';

export const serviceStageKeys = {
  all: ['service-stages'] as const,
  stages: (serviceId: number) => [...serviceStageKeys.all, serviceId, 'stages'] as const,
  templates: (serviceId: number) =>
    [...serviceStageKeys.all, serviceId, 'templates'] as const,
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

export function useServiceStages(serviceId: number | null) {
  return useQuery({
    queryKey: serviceStageKeys.stages(serviceId ?? 0),
    queryFn: () =>
      request<{ stages: ServiceStage[] }>(`/api/services/${serviceId}/stages`).then(
        (r) => r.stages
      ),
    enabled: !!serviceId,
  });
}

export function useServiceTemplates(serviceId: number | null) {
  return useQuery({
    queryKey: serviceStageKeys.templates(serviceId ?? 0),
    queryFn: () =>
      request<{ templates: ServiceTaskTemplate[] }>(
        `/api/services/${serviceId}/templates`
      ).then((r) => r.templates),
    enabled: !!serviceId,
  });
}

/** All stage and template mutations for one service. */
export function useServiceStageMutations(serviceId: number) {
  const queryClient = useQueryClient();
  const base = `/api/services/${serviceId}`;
  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: serviceStageKeys.stages(serviceId) }),
      queryClient.invalidateQueries({ queryKey: serviceStageKeys.templates(serviceId) }),
    ]);
  const opts = { onSuccess: invalidate };

  return {
    addStage: useMutation({
      mutationFn: (input: { name: string; isTerminal?: boolean }) =>
        request(`${base}/stages`, { method: 'POST', body: JSON.stringify(input) }),
      ...opts,
    }),
    updateStage: useMutation({
      mutationFn: ({ id, ...input }: { id: number; name?: string; isTerminal?: boolean }) =>
        request(`${base}/stages/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
      ...opts,
    }),
    deleteStage: useMutation({
      mutationFn: (id: number) => request(`${base}/stages/${id}`, { method: 'DELETE' }),
      ...opts,
    }),
    reorderStages: useMutation({
      mutationFn: (order: number[]) =>
        request(`${base}/stages`, { method: 'PUT', body: JSON.stringify({ order }) }),
      // Show the new order immediately; roll back if the server refuses.
      onMutate: async (order: number[]) => {
        const key = serviceStageKeys.stages(serviceId);
        await queryClient.cancelQueries({ queryKey: key });
        const previous = queryClient.getQueryData<ServiceStage[]>(key);
        if (previous) {
          const byId = new Map(previous.map((s) => [s.id, s]));
          queryClient.setQueryData(
            key,
            order.map((id, position) => ({ ...byId.get(id)!, position }))
          );
        }
        return { previous };
      },
      onError: (_err, _order, context) => {
        if (context?.previous) {
          queryClient.setQueryData(serviceStageKeys.stages(serviceId), context.previous);
        }
      },
      onSettled: invalidate,
    }),
    addTemplate: useMutation({
      mutationFn: (input: {
        title: string;
        stageId: number | null;
        offsetDays?: number;
        assignStaffId?: number | null;
      }) => request(`${base}/templates`, { method: 'POST', body: JSON.stringify(input) }),
      ...opts,
    }),
    updateTemplate: useMutation({
      mutationFn: ({
        id,
        ...input
      }: {
        id: number;
        title?: string;
        offsetDays?: number;
        assignStaffId?: number | null;
      }) =>
        request(`${base}/templates/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
      ...opts,
    }),
    deleteTemplate: useMutation({
      mutationFn: (id: number) => request(`${base}/templates/${id}`, { method: 'DELETE' }),
      ...opts,
    }),
  };
}
