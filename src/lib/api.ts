import type { TaskDTO, TaskListResponse } from '../shared/types.ts';
import type {
  CreateTaskInput,
  TaskQueryInput,
  UpdateTaskInput,
} from '../shared/validation.ts';

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string[] | undefined>;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string[] | undefined>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    const message =
      typeof data.error === 'string' && data.error.length > 0
        ? data.error
        : `Request failed with status ${response.status}.`;
    const fieldErrors =
      data.fieldErrors && typeof data.fieldErrors === 'object'
        ? (data.fieldErrors as Record<string, string[] | undefined>)
        : undefined;
    throw new ApiError(message, response.status, fieldErrors);
  }

  return data as T;
}

export const tasksApi = {
  list: (query: Partial<TaskQueryInput> = {}) => {
    const params = new URLSearchParams();
    if (query.status && query.status !== 'all') params.set('status', query.status);
    if (query.priority && query.priority !== 'all') params.set('priority', query.priority);
    if (query.category && query.category !== 'all') params.set('category', query.category);
    if (query.sort) params.set('sort', query.sort);
    if (query.q && query.q.trim()) params.set('q', query.q.trim());
    const qs = params.toString();
    return request<TaskListResponse>(`/api/tasks${qs ? `?${qs}` : ''}`);
  },
  create: (input: CreateTaskInput) =>
    request<{ task: TaskDTO }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  update: (id: string, input: UpdateTaskInput) =>
    request<{ task: TaskDTO }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  remove: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  clearAll: () =>
    request<{ ok: boolean; removed: number }>('/api/tasks', {
      method: 'DELETE',
    }),
  seedStarter: () =>
    request<{ inserted: number }>('/api/tasks/seed-starter', {
      method: 'POST',
    }),
};
