import type {
  TaskDTO,
  TaskListResponse,
  UserDTO,
} from '../shared/types.ts';
import type {
  CreateTaskInput,
  SignInInput,
  SignUpInput,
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
  headers.set('X-Requested-With', 'clearlist');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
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

export const authApi = {
  me: () => request<{ user: UserDTO }>('/api/auth/me'),
  signUp: (input: SignUpInput) =>
    request<{ user: UserDTO }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  signIn: (input: SignInInput) =>
    request<{ user: UserDTO }>('/api/auth/signin', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  signOut: () =>
    request<{ ok: boolean }>('/api/auth/signout', {
      method: 'POST',
    }),
};

export const tasksApi = {
  list: (query: Partial<TaskQueryInput> = {}) => {
    const params = new URLSearchParams();
    if (query.status && query.status !== 'all') params.set('status', query.status);
    if (query.priority && query.priority !== 'all') params.set('priority', query.priority);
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
  seedStarter: () =>
    request<{ inserted: number }>('/api/tasks/seed-starter', {
      method: 'POST',
    }),
};
