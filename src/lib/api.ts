import type { TaskDTO, TaskListResponse } from '../shared/types.ts';
import type {
  CreateTaskInput,
  TaskQueryInput,
  UpdateTaskInput,
} from '../shared/validation.ts';
import { fallbackTasksStore, subscribeFallbackSync } from './fallbackStore.ts';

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

let useLocalFallback = false;

export function isUsingLocalFallback(): boolean {
  return useLocalFallback;
}

async function requestBackend<T>(
  url: string,
  init: RequestInit = {}
): Promise<{ ok: true; data: T } | { ok: false; fallback: true }> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
    });
  } catch {
    useLocalFallback = true;
    return { ok: false, fallback: true };
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const text = await response.text();

  if (
    (!isJson && (response.status === 404 || response.status === 405 || response.status >= 500)) ||
    (response.status === 404 && !url.match(/\/api\/tasks\/[^/?]+$/))
  ) {
    useLocalFallback = true;
    return { ok: false, fallback: true };
  }

  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (response.status === 404 || response.status >= 500) {
        useLocalFallback = true;
        return { ok: false, fallback: true };
      }
      data = {};
    }
  }

  if (!response.ok) {
    const message =
      typeof data.error === 'string' && data.error.length > 0
        ? data.error
        : 'Unable to complete this request. Please try again.';
    const fieldErrors =
      data.fieldErrors && typeof data.fieldErrors === 'object'
        ? (data.fieldErrors as Record<string, string[] | undefined>)
        : undefined;
    throw new ApiError(message, response.status, fieldErrors);
  }

  return { ok: true, data: data as T };
}

export const tasksApi = {
  list: async (query: Partial<TaskQueryInput> = {}): Promise<TaskListResponse> => {
    if (useLocalFallback) {
      return fallbackTasksStore.list(query);
    }
    const params = new URLSearchParams();
    if (query.status && query.status !== 'all') params.set('status', query.status);
    if (query.priority && query.priority !== 'all') params.set('priority', query.priority);
    if (query.category && query.category !== 'all') params.set('category', query.category);
    if (query.sort) params.set('sort', query.sort);
    if (query.q && query.q.trim()) params.set('q', query.q.trim());
    const qs = params.toString();

    const res = await requestBackend<TaskListResponse>(
      `/api/tasks${qs ? `?${qs}` : ''}`
    );
    return res.ok ? res.data : fallbackTasksStore.list(query);
  },

  create: async (input: CreateTaskInput): Promise<{ task: TaskDTO }> => {
    if (useLocalFallback) {
      return fallbackTasksStore.create(input);
    }
    const res = await requestBackend<{ task: TaskDTO }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.ok ? res.data : fallbackTasksStore.create(input);
  },

  update: async (id: string, input: UpdateTaskInput): Promise<{ task: TaskDTO }> => {
    if (useLocalFallback) {
      const updated = fallbackTasksStore.update(id, input);
      if (!updated) throw new ApiError('Task not found.', 404);
      return updated;
    }
    const res = await requestBackend<{ task: TaskDTO }>(
      `/api/tasks/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      }
    );
    if (res.ok) return res.data;
    const updated = fallbackTasksStore.update(id, input);
    if (!updated) throw new ApiError('Task not found.', 404);
    return updated;
  },

  remove: async (id: string): Promise<{ ok: boolean; id: string }> => {
    if (useLocalFallback) {
      const removed = fallbackTasksStore.remove(id);
      if (!removed) throw new ApiError('Task not found.', 404);
      return removed;
    }
    const res = await requestBackend<{ ok: boolean; id: string }>(
      `/api/tasks/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    );
    if (res.ok) return res.data;
    const removed = fallbackTasksStore.remove(id);
    if (!removed) throw new ApiError('Task not found.', 404);
    return removed;
  },

  clearAll: async (): Promise<{ ok: boolean; removed: number }> => {
    if (useLocalFallback) {
      return fallbackTasksStore.clearAll();
    }
    const res = await requestBackend<{ ok: boolean; removed: number }>('/api/tasks', {
      method: 'DELETE',
    });
    return res.ok ? res.data : fallbackTasksStore.clearAll();
  },

  seedStarter: async (): Promise<{ inserted: number }> => {
    if (useLocalFallback) {
      return fallbackTasksStore.seedStarter();
    }
    const res = await requestBackend<{ inserted: number }>('/api/tasks/seed-starter', {
      method: 'POST',
    });
    return res.ok ? res.data : fallbackTasksStore.seedStarter();
  },

  subscribeSync(onChange: () => void): () => void {
    const unsubFallback = subscribeFallbackSync(onChange);
    if (useLocalFallback) {
      return unsubFallback;
    }

    const source = new EventSource('/api/tasks/stream');
    source.addEventListener('tasks_changed', onChange);
    source.onerror = () => {
      source.close();
    };

    return () => {
      unsubFallback();
      source.removeEventListener('tasks_changed', onChange);
      source.close();
    };
  },
};
