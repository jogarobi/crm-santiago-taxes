import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Touchpoint,
  CreateTouchpointInput,
  TouchpointType,
} from '@/lib/types/touchpoint';
import { historyKeys } from '@/hooks/use-history';

// Query Keys
export const touchpointKeys = {
  all: ['touchpoints'] as const,
  lists: () => [...touchpointKeys.all, 'list'] as const,
  list: (params: FetchTouchpointsParams) => [...touchpointKeys.lists(), params] as const,
};

// Types
export interface TouchpointsResponse {
  success: boolean;
  touchpoints: Touchpoint[];
  count: number;
}

export interface TouchpointResponse {
  success: boolean;
  touchpoint: Touchpoint;
}

export interface FetchTouchpointsParams {
  accountId?: number;
  businessId?: number;
  dateFrom?: string;
  dateTo?: string;
}

// API Functions
async function fetchTouchpoints(params: FetchTouchpointsParams): Promise<TouchpointsResponse> {
  const urlParams = new URLSearchParams();

  if (params.accountId !== undefined) {
    urlParams.append('accountId', params.accountId.toString());
  }
  if (params.businessId !== undefined) {
    urlParams.append('businessId', params.businessId.toString());
  }
  if (params.dateFrom) {
    urlParams.append('dateFrom', params.dateFrom);
  }
  if (params.dateTo) {
    urlParams.append('dateTo', params.dateTo);
  }

  const response = await fetch(`/api/touchpoints?${urlParams.toString()}`);
  if (!response.ok) {
    throw new Error('Failed to fetch touchpoints');
  }
  return response.json();
}

async function createTouchpoint(data: CreateTouchpointInput): Promise<TouchpointResponse> {
  const response = await fetch('/api/touchpoints', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error('Failed to create touchpoint');
  }
  return response.json();
}

// Hooks
export function useTouchpoints(params: FetchTouchpointsParams) {
  return useQuery({
    queryKey: touchpointKeys.list(params),
    queryFn: () => fetchTouchpoints(params),
    enabled: !!(params.accountId || params.businessId),
  });
}

export function useCreateTouchpoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTouchpointInput) => createTouchpoint(data),
    onSuccess: (_, variables) => {
      if (variables.accountId) {
        queryClient.invalidateQueries({
          queryKey: touchpointKeys.list({ accountId: variables.accountId }),
        });
      }
      if (variables.businessId) {
        queryClient.invalidateQueries({
          queryKey: touchpointKeys.list({ businessId: variables.businessId }),
        });
      }
    },
  });
}

export type UpdateTouchpointInput = {
  id: number;
  type?: TouchpointType;
  note?: string;
  /** null unlinks the service. */
  serviceId?: number | null;
};

export type UpdatedTouchpoint = {
  id: number;
  title: string;
  entity: string | null;
  entityId: number | null;
  typeName?: string;
  typeIcon?: string | null;
  serviceName?: string | null;
};

async function updateTouchpoint({
  id,
  ...data
}: UpdateTouchpointInput): Promise<UpdatedTouchpoint> {
  const response = await fetch(`/api/touchpoints/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(json.error || 'Failed to update touchpoint');
  }
  return json.touchpoint;
}

export function useUpdateTouchpoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateTouchpoint,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: touchpointKeys.all });
      queryClient.invalidateQueries({ queryKey: historyKeys.all });
    },
  });
}

async function deleteTouchpoint(id: number): Promise<void> {
  const response = await fetch(`/api/touchpoints/${id}`, { method: 'DELETE' });
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.error || 'Failed to delete touchpoint');
  }
}

export function useDeleteTouchpoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteTouchpoint,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: touchpointKeys.all });
      queryClient.invalidateQueries({ queryKey: historyKeys.all });
    },
  });
}
