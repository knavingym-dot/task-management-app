import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  TaskDTO,
  TaskPriority,
  TaskStatus,
  TaskSummary,
} from '../../src/shared/types.ts';
import type {
  CreateTaskInput,
  TaskQueryInput,
  UpdateTaskInput,
} from '../../src/shared/validation.ts';

interface TaskRow {
  id: string;
  title: string;
  description: string;
  category: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

function mapTask(row: TaskRow): TaskDTO {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listTasks(db: DatabaseSync, query: TaskQueryInput): TaskDTO[] {
  const conditions: string[] = [];
  const params: Array<string> = [];

  if (query.status && query.status !== 'all') {
    conditions.push('status = ?');
    params.push(query.status);
  }

  if (query.priority && query.priority !== 'all') {
    conditions.push('priority = ?');
    params.push(query.priority);
  }

  if (query.category && query.category !== 'all') {
    conditions.push('category = ?');
    params.push(query.category);
  }

  if (query.q && query.q.length > 0) {
    conditions.push(
      '(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(category) LIKE ?)'
    );
    const pattern = `%${query.q.toLowerCase()}%`;
    params.push(pattern, pattern, pattern);
  }

  let orderBy = 'updated_at DESC, created_at DESC';
  if (query.sort === 'due_asc') {
    orderBy = 'CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC, due_date ASC, updated_at DESC';
  } else if (query.sort === 'due_desc') {
    orderBy = 'CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC, due_date DESC, updated_at DESC';
  } else if (query.sort === 'priority_desc') {
    orderBy =
      "CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END ASC, updated_at DESC";
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, title, description, category, status, priority, due_date, created_at, updated_at
    FROM tasks
    ${whereClause}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params) as unknown as TaskRow[];
  return rows.map(mapTask);
}

export function getTaskSummary(db: DatabaseSync): TaskSummary {
  const todayIso = new Date().toISOString().slice(0, 10);
  const row = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN status = 'todo' THEN 1 ELSE 0 END), 0) AS todo,
        COALESCE(SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress,
        COALESCE(SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END), 0) AS done,
        COALESCE(SUM(CASE WHEN status != 'done' AND due_date IS NOT NULL AND due_date < ? THEN 1 ELSE 0 END), 0) AS overdue,
        COALESCE(SUM(CASE WHEN status != 'done' AND priority = 'high' THEN 1 ELSE 0 END), 0) AS high_priority_open,
        COALESCE(SUM(CASE WHEN priority = 'high' THEN 1 ELSE 0 END), 0) AS priority_high,
        COALESCE(SUM(CASE WHEN priority = 'medium' THEN 1 ELSE 0 END), 0) AS priority_medium,
        COALESCE(SUM(CASE WHEN priority = 'low' THEN 1 ELSE 0 END), 0) AS priority_low
      FROM tasks
    `
    )
    .get(todayIso) as {
    total: number;
    todo: number;
    in_progress: number;
    done: number;
    overdue: number;
    high_priority_open: number;
    priority_high: number;
    priority_medium: number;
    priority_low: number;
  };

  const categoryRows = db
    .prepare(
      `
      SELECT category AS name, COUNT(*) AS count
      FROM tasks
      GROUP BY category
      ORDER BY count DESC, category ASC
    `
    )
    .all() as Array<{ name: string; count: number }>;

  return {
    total: row.total,
    todo: row.todo,
    inProgress: row.in_progress,
    done: row.done,
    overdue: row.overdue,
    highPriorityOpen: row.high_priority_open,
    categories: categoryRows,
    priorities: {
      high: row.priority_high,
      medium: row.priority_medium,
      low: row.priority_low,
    },
  };
}

export function findTaskById(db: DatabaseSync, taskId: string): TaskDTO | null {
  const row = db
    .prepare(
      `
      SELECT id, title, description, category, status, priority, due_date, created_at, updated_at
      FROM tasks
      WHERE id = ?
    `
    )
    .get(taskId) as TaskRow | undefined;

  return row ? mapTask(row) : null;
}

export function createTask(db: DatabaseSync, input: CreateTaskInput): TaskDTO {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const title = input.title;
  const description = input.description ?? '';
  const category = input.category ?? 'Data Structures';
  const status = input.status ?? 'todo';
  const priority = input.priority ?? 'medium';
  const dueDate = input.dueDate ?? null;

  db.prepare(
    `
    INSERT INTO tasks (id, title, description, category, status, priority, due_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(id, title, description, category, status, priority, dueDate, now, now);

  return {
    id,
    title,
    description,
    category,
    status,
    priority,
    dueDate,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateTask(
  db: DatabaseSync,
  taskId: string,
  input: UpdateTaskInput
): TaskDTO | null {
  const existing = findTaskById(db, taskId);
  if (!existing) {
    return null;
  }

  const nextTitle = input.title !== undefined ? input.title : existing.title;
  const nextDescription =
    input.description !== undefined ? input.description : existing.description;
  const nextCategory =
    input.category !== undefined ? input.category : existing.category;
  const nextStatus = input.status !== undefined ? input.status : existing.status;
  const nextPriority = input.priority !== undefined ? input.priority : existing.priority;
  const nextDueDate = input.dueDate !== undefined ? input.dueDate : existing.dueDate;
  const updatedAt = new Date().toISOString();

  const result = db
    .prepare(
      `
      UPDATE tasks
      SET title = ?, description = ?, category = ?, status = ?, priority = ?, due_date = ?, updated_at = ?
      WHERE id = ?
    `
    )
    .run(
      nextTitle,
      nextDescription,
      nextCategory,
      nextStatus,
      nextPriority,
      nextDueDate,
      updatedAt,
      taskId
    );

  if (result.changes === 0) {
    return null;
  }

  return {
    ...existing,
    title: nextTitle,
    description: nextDescription,
    category: nextCategory,
    status: nextStatus,
    priority: nextPriority,
    dueDate: nextDueDate,
    updatedAt,
  };
}

export function deleteTask(db: DatabaseSync, taskId: string): boolean {
  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
  return result.changes > 0;
}

export function clearAllTasks(db: DatabaseSync): number {
  const result = db.prepare('DELETE FROM tasks').run();
  return Number(result.changes || 0);
}

export function countTasks(db: DatabaseSync): number {
  const row = db.prepare('SELECT COUNT(*) as count FROM tasks').get() as {
    count: number;
  };
  return row.count;
}
