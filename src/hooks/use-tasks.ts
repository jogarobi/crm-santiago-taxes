import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Task,
  CreateTaskInput,
  UpdateTaskInput,
  TaskStatus,
  TaskScope,
} from '@/lib/types/task';

// Query Keys
export const taskKeys = {
  all: ['tasks'] as const,
  lists: () => [...taskKeys.all, 'list'] as const,
  list: (params?: FetchTasksParams) =>
    [...taskKeys.lists(), params] as const,
  details: () => [...taskKeys.all, 'detail'] as const,
  detail: (taskId: number) => [...taskKeys.details(), taskId] as const,
};

// Types
export interface FetchTasksParams {
  accountId?: number;
  businessId?: number;
  serviceId?: number;
  stageId?: number;
  /** Sub-items of this work item. */
  parentTaskId?: number;
  /** service = linked to a service; general = no service. */
  kind?: 'service' | 'general';
  /** Hide sub-items. */
  topLevel?: boolean;
  /** Open service items with no movement for the stalled setting. */
  stalled?: boolean;
  /** 'open' = anything not done. */
  status?: TaskStatus | 'open';
  scope?: TaskScope;
  /** 'completed': most recently completed first. Default: by due date. */
  sort?: 'completed';
  assignedTo?: string;
  search?: string;
  dateField?: 'dueAt' | 'completedAt' | 'createdAt';
  undated?: boolean;
  waiting?: boolean;
  party?: 'people' | 'businesses';
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
}

export interface TasksResponse {
  success: boolean;
  tasks: Task[];
  count: number;
  total: number;
  hasMore: boolean;
}

export interface TaskResponse {
  success: boolean;
  task: Task;
  /** Set when completing a recurring task created its next occurrence. */
  next?: Task | null;
}

// API Functions
async function fetchTasks(
  params?: FetchTasksParams
): Promise<TasksResponse> {
  const urlParams = new URLSearchParams();

  if (params?.accountId !== undefined) {
    urlParams.append('accountId', params.accountId.toString());
  }
  if (params?.businessId !== undefined) {
    urlParams.append('businessId', params.businessId.toString());
  }
  for (const key of ['serviceId', 'stageId', 'parentTaskId'] as const) {
    if (params?.[key] !== undefined) urlParams.append(key, String(params[key]));
  }
  if (params?.kind) urlParams.append('kind', params.kind);
  if (params?.topLevel) urlParams.append('topLevel', 'true');
  if (params?.stalled) urlParams.append('stalled', 'true');
  if (params?.scope) {
    urlParams.append('scope', params.scope);
  }
  if (params?.sort) {
    urlParams.append('sort', params.sort);
  }
  if (params?.status) {
    urlParams.append('status', params.status);
  }
  if (params?.assignedTo) {
    urlParams.append('assignedTo', params.assignedTo);
  }
  if (params?.search) {
    urlParams.append('search', params.search);
  }
  if (params?.dateField) urlParams.set('dateField', params.dateField);
  if (params?.undated) urlParams.set('undated', 'true');
  if (params?.waiting !== undefined) urlParams.set('waiting', String(params.waiting));
  if (params?.party) urlParams.set('party', params.party);
  if (params?.dateFrom) {
    urlParams.append('dateFrom', params.dateFrom);
  }
  if (params?.dateTo) {
    urlParams.append('dateTo', params.dateTo);
  }
  if (params?.limit !== undefined) {
    urlParams.append('limit', params.limit.toString());
  }
  if (params?.offset !== undefined) {
    urlParams.append('offset', params.offset.toString());
  }

  const response = await fetch(`/api/tasks?${urlParams.toString()}`);
  if (!response.ok) {
    throw new Error('Failed to fetch tasks');
  }
  return response.json();
}

async function fetchTask(taskId: number): Promise<TaskResponse> {
  const response = await fetch(`/api/tasks/${taskId}`);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to fetch task');
  }
  return response.json();
}

async function createTask(data: CreateTaskInput): Promise<TaskResponse> {
  const response = await fetch('/api/tasks', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to create task');
  }
  return response.json();
}

async function updateTask(
  taskId: number,
  data: UpdateTaskInput
): Promise<TaskResponse> {
  const response = await fetch(`/api/tasks/${taskId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to update task');
  }
  return response.json();
}

async function deleteTask(taskId: number): Promise<{ success: boolean; message: string }> {
  const response = await fetch(`/api/tasks/${taskId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to delete task');
  }
  return response.json();
}

// Hooks
export function useTasks(params?: FetchTasksParams) {
  return useQuery({
    queryKey: taskKeys.list(params),
    queryFn: () => fetchTasks(params),
  });
}

export function useTask(taskId: number) {
  return useQuery({
    queryKey: taskKeys.detail(taskId),
    queryFn: () => fetchTask(taskId),
    enabled: !!taskId,
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTaskInput) => createTask(data),
    onSuccess: () => {
      // Invalidate all task list queries
      queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'tasks' &&
          query.queryKey[1] === 'list',
      });
    },
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, data }: { taskId: number; data: UpdateTaskInput }) =>
      updateTask(taskId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(variables.taskId) });
      // Invalidate all list queries to refresh the board
      queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'tasks' &&
          query.queryKey[1] === 'list',
      });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: number) => deleteTask(taskId),
    onSuccess: (_, taskId) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
      // Invalidate all list queries
      queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'tasks' &&
          query.queryKey[1] === 'list',
      });
    },
  });
}
