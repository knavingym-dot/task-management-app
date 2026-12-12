import {
  type TaskDTO,
  type TaskListResponse,
  type TaskPriority,
  type TaskStatus,
  type TaskSummary,
} from '../shared/types.ts';
import type {
  CreateTaskInput,
  TaskQueryInput,
  UpdateTaskInput,
} from '../shared/validation.ts';

const STORAGE_KEY = 'clearlist_workspace_tasks_v2';
const SEEDED_KEY = 'clearlist_workspace_seeded_v2';
const CHANNEL_NAME = 'clearlist_tasks_sync';

function addDaysIso(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function createStarterTasks(): TaskDTO[] {
  const baseTime = Date.now();
  const templates: Array<{
    title: string;
    description: string;
    category: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueOffsetDays: number | null;
  }> = [
    {
      title: 'Implement Red-Black Tree Insertion & Rotation Cases',
      description:
        'Code left/right rotations and color-flip rebalancing rules, then validate black-height invariants across randomized stress tests.',
      category: 'Data Structures',
      status: 'in_progress',
      priority: 'high',
      dueOffsetDays: 1,
    },
    {
      title: 'Build Min-Heap & Priority Queue for Top-K Queries',
      description:
        'Implement array-backed heapifyUp and heapifyDown in O(log n) and benchmark against sorted streaming inputs.',
      category: 'Data Structures',
      status: 'done',
      priority: 'medium',
      dueOffsetDays: -1,
    },
    {
      title: 'Benchmark HashMap Open Addressing vs Separate Chaining',
      description:
        'Measure cache locality, probe sequence length, and resize latency at 0.5, 0.75, and 0.9 load factors.',
      category: 'Data Structures',
      status: 'todo',
      priority: 'medium',
      dueOffsetDays: 4,
    },
    {
      title: 'Refactor Payment Worker with Java 21 Virtual Threads',
      description:
        'Replace bounded platform thread pools with structured concurrency and verify pin-free synchronization around JDBC calls.',
      category: 'Java Programming',
      status: 'in_progress',
      priority: 'high',
      dueOffsetDays: 2,
    },
    {
      title: 'Master Java Streams, Collectors & Optional Pipelines',
      description:
        'Refactor nested imperative loops into readable groupingBy, partitioningBy, and flatMap pipelines.',
      category: 'Java Programming',
      status: 'done',
      priority: 'low',
      dueOffsetDays: -2,
    },
    {
      title: 'Write JUnit 5 Parameterized Tests for Order Validator',
      description:
        'Cover edge cases for multi-currency rounding, expired promo codes, and idempotency key conflicts using @MethodSource.',
      category: 'Java Programming',
      status: 'todo',
      priority: 'medium',
      dueOffsetDays: 5,
    },
    {
      title: 'Solve Dynamic Programming: 0/1 Knapsack & LCS Patterns',
      description:
        'Compare top-down memoization with bottom-up 1D rolling arrays and document state transition invariants.',
      category: 'Algorithms',
      status: 'todo',
      priority: 'high',
      dueOffsetDays: 3,
    },
    {
      title: 'Implement Dijkstra & Bellman-Ford Shortest Path Lab',
      description:
        'Handle weighted directed graphs, priority queue relaxation, and negative-weight cycle detection.',
      category: 'Algorithms',
      status: 'todo',
      priority: 'medium',
      dueOffsetDays: 6,
    },
    {
      title: 'Design Idempotent Webhook Processor with Transactional Outbox',
      description:
        'Draft sequence diagrams for deduplicating retried events and guaranteeing at-least-once delivery without distributed locks.',
      category: 'System Architecture',
      status: 'todo',
      priority: 'high',
      dueOffsetDays: 3,
    },
    {
      title: 'Document API Rate-Limiting Strategy (Token Bucket)',
      description:
        'Compare per-tenant sliding window counters against distributed token buckets and define HTTP 429 retry headers.',
      category: 'System Architecture',
      status: 'done',
      priority: 'low',
      dueOffsetDays: -3,
    },
    {
      title: 'Optimize Composite B-Tree Indexes for Reporting Queries',
      description:
        'Inspect EXPLAIN QUERY PLAN outputs on multi-column filters and eliminate sequential scans on high-volume audit tables.',
      category: 'Database Engineering',
      status: 'todo',
      priority: 'medium',
      dueOffsetDays: 4,
    },
    {
      title: 'Configure Multi-Stage Docker Build for Spring Boot API',
      description:
        'Trim final container image using distroless JRE base, layer-cached Maven dependencies, and non-root runtime user.',
      category: 'Cloud & DevOps',
      status: 'todo',
      priority: 'medium',
      dueOffsetDays: 7,
    },
  ];

  return templates.map((item, idx) => {
    const timestamp = new Date(baseTime - (templates.length - idx) * 60_000).toISOString();
    return {
      id: crypto.randomUUID(),
      title: item.title,
      description: item.description,
      category: item.category,
      status: item.status,
      priority: item.priority,
      dueDate: item.dueOffsetDays === null ? null : addDaysIso(item.dueOffsetDays),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });
}

function readTasks(): TaskDTO[] {
  try {
    const seeded = window.localStorage.getItem(SEEDED_KEY);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!seeded) {
      const initial = raw ? (JSON.parse(raw) as TaskDTO[]) : createStarterTasks();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      window.localStorage.setItem(SEEDED_KEY, '1');
      return initial;
    }
    return raw ? (JSON.parse(raw) as TaskDTO[]) : [];
  } catch {
    return createStarterTasks();
  }
}

function writeTasks(tasks: TaskDTO[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    window.localStorage.setItem(SEEDED_KEY, '1');
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage({ type: 'tasks_changed' });
      channel.close();
    }
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

function computeSummary(tasks: TaskDTO[]): TaskSummary {
  const todayIso = new Date().toISOString().slice(0, 10);
  const categoryMap = new Map<string, number>();

  let todo = 0;
  let inProgress = 0;
  let done = 0;
  let overdue = 0;
  let highPriorityOpen = 0;
  let high = 0;
  let medium = 0;
  let low = 0;

  for (const task of tasks) {
    if (task.status === 'todo') todo += 1;
    else if (task.status === 'in_progress') inProgress += 1;
    else done += 1;

    if (task.status !== 'done' && task.dueDate && task.dueDate < todayIso) {
      overdue += 1;
    }
    if (task.status !== 'done' && task.priority === 'high') {
      highPriorityOpen += 1;
    }
    if (task.priority === 'high') high += 1;
    else if (task.priority === 'medium') medium += 1;
    else low += 1;

    categoryMap.set(task.category, (categoryMap.get(task.category) ?? 0) + 1);
  }

  const categories = Array.from(categoryMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    total: tasks.length,
    todo,
    inProgress,
    done,
    overdue,
    highPriorityOpen,
    categories,
    priorities: { high, medium, low },
  };
}

export function subscribeFallbackSync(onChange: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener('storage', handleStorage);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = () => onChange();
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    channel?.close();
  };
}

export const fallbackTasksStore = {
  list(query: Partial<TaskQueryInput> = {}): TaskListResponse {
    const all = readTasks();
    const summary = computeSummary(all);

    let filtered = all.slice();
    if (query.status && query.status !== 'all') {
      filtered = filtered.filter((t) => t.status === query.status);
    }
    if (query.priority && query.priority !== 'all') {
      filtered = filtered.filter((t) => t.priority === query.priority);
    }
    if (query.category && query.category !== 'all') {
      filtered = filtered.filter((t) => t.category === query.category);
    }
    if (query.q && query.q.trim()) {
      const needle = query.q.trim().toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.title.toLowerCase().includes(needle) ||
          t.description.toLowerCase().includes(needle) ||
          t.category.toLowerCase().includes(needle)
      );
    }

    const priorityRank: Record<TaskPriority, number> = { high: 1, medium: 2, low: 3 };
    filtered.sort((a, b) => {
      if (query.sort === 'due_asc') {
        if (!a.dueDate && !b.dueDate) return b.updatedAt.localeCompare(a.updatedAt);
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate) || b.updatedAt.localeCompare(a.updatedAt);
      }
      if (query.sort === 'due_desc') {
        if (!a.dueDate && !b.dueDate) return b.updatedAt.localeCompare(a.updatedAt);
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return b.dueDate.localeCompare(a.dueDate) || b.updatedAt.localeCompare(a.updatedAt);
      }
      if (query.sort === 'priority_desc') {
        return (
          priorityRank[a.priority] - priorityRank[b.priority] ||
          b.updatedAt.localeCompare(a.updatedAt)
        );
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    return { tasks: filtered, summary };
  },

  create(input: CreateTaskInput): { task: TaskDTO } {
    const all = readTasks();
    const now = new Date().toISOString();
    const task: TaskDTO = {
      id: crypto.randomUUID(),
      title: input.title,
      description: input.description ?? '',
      category: input.category ?? 'Data Structures',
      status: input.status ?? 'todo',
      priority: input.priority ?? 'medium',
      dueDate: input.dueDate ?? null,
      createdAt: now,
      updatedAt: now,
    };
    writeTasks([task, ...all]);
    return { task };
  },

  update(id: string, input: UpdateTaskInput): { task: TaskDTO } | null {
    const all = readTasks();
    const idx = all.findIndex((t) => t.id === id);
    if (idx === -1) return null;

    const existing = all[idx];
    const updated: TaskDTO = {
      ...existing,
      title: input.title !== undefined ? input.title : existing.title,
      description:
        input.description !== undefined ? input.description : existing.description,
      category: input.category !== undefined ? input.category : existing.category,
      status: input.status !== undefined ? input.status : existing.status,
      priority: input.priority !== undefined ? input.priority : existing.priority,
      dueDate: input.dueDate !== undefined ? input.dueDate : existing.dueDate,
      updatedAt: new Date().toISOString(),
    };
    all[idx] = updated;
    writeTasks(all);
    return { task: updated };
  },

  remove(id: string): { ok: boolean; id: string } | null {
    const all = readTasks();
    const next = all.filter((t) => t.id !== id);
    if (next.length === all.length) return null;
    writeTasks(next);
    return { ok: true, id };
  },

  clearAll(): { ok: boolean; removed: number } {
    const all = readTasks();
    writeTasks([]);
    return { ok: true, removed: all.length };
  },

  seedStarter(): { inserted: number } {
    const all = readTasks();
    if (all.length > 0) {
      return { inserted: 0 };
    }
    const seeded = createStarterTasks();
    writeTasks(seeded);
    return { inserted: seeded.length };
  },
};
