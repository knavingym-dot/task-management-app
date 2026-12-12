import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  TaskDTO,
  TaskPriority,
  TaskStatus,
  TaskSummary,
  UserDTO,
} from '../../src/shared/types.ts';
import type {
  CreateTaskInput,
  TaskQueryInput,
  UpdateTaskInput,
} from '../../src/shared/validation.ts';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

function mapUser(row: UserRow): UserDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}

function mapTask(row: TaskRow): TaskDTO {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function findUserByEmail(
  db: DatabaseSync,
  email: string
): (UserDTO & { passwordHash: string }) | null {
  const row = db
    .prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?')
    .get(email) as UserRow | undefined;

  if (!row) return null;
  return {
    ...mapUser(row),
    passwordHash: row.password_hash,
  };
}

export function findUserById(db: DatabaseSync, userId: string): UserDTO | null {
  const row = db
    .prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE id = ?')
    .get(userId) as UserRow | undefined;

  return row ? mapUser(row) : null;
}

export function createUser(
  db: DatabaseSync,
  input: { name: string; email: string; passwordHash: string }
): UserDTO {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, input.name, input.email, input.passwordHash, createdAt);

  return {
    id,
    name: input.name,
    email: input.email,
    createdAt,
  };
}

export function listTasksForUser(
  db: DatabaseSync,
  userId: string,
  query: TaskQueryInput
): TaskDTO[] {
  const conditions: string[] = ['user_id = ?'];
  const params: Array<string> = [userId];

  if (query.status && query.status !== 'all') {
    conditions.push('status = ?');
    params.push(query.status);
  }

  if (query.priority && query.priority !== 'all') {
    conditions.push('priority = ?');
    params.push(query.priority);
  }

  if (query.q && query.q.length > 0) {
    conditions.push('(LOWER(title) LIKE ? OR LOWER(description) LIKE ?)');
    const pattern = `%${query.q.toLowerCase()}%`;
    params.push(pattern, pattern);
  }

  let orderBy = 'updated_at DESC, created_at DESC';
  if (query.sort === 'due_asc') {
    orderBy = 'CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC, due_date ASC, updated_at DESC';
  } else if (query.sort === 'due_desc') {
    orderBy = 'CASE WHEN due_date IS NULL THEN 1 ELSE 0 END ASC, due_date DESC, updated_at DESC';
  }

  const sql = `
    SELECT id, user_id, title, description, status, priority, due_date, created_at, updated_at
    FROM tasks
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params) as unknown as TaskRow[];
  return rows.map(mapTask);
}

export function getTaskSummaryForUser(db: DatabaseSync, userId: string): TaskSummary {
  const todayIso = new Date().toISOString().slice(0, 10);
  const row = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN status = 'todo' THEN 1 ELSE 0 END), 0) AS todo,
        COALESCE(SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress,
        COALESCE(SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END), 0) AS done,
        COALESCE(SUM(CASE WHEN status != 'done' AND due_date IS NOT NULL AND due_date < ? THEN 1 ELSE 0 END), 0) AS overdue
      FROM tasks
      WHERE user_id = ?
    `
    )
    .get(todayIso, userId) as {
    total: number;
    todo: number;
    in_progress: number;
    done: number;
    overdue: number;
  };

  return {
    total: row.total,
    todo: row.todo,
    inProgress: row.in_progress,
    done: row.done,
    overdue: row.overdue,
  };
}

export function findTaskByIdForUser(
  db: DatabaseSync,
  taskId: string,
  userId: string
): TaskDTO | null {
  const row = db
    .prepare(
      `
      SELECT id, user_id, title, description, status, priority, due_date, created_at, updated_at
      FROM tasks
      WHERE id = ? AND user_id = ?
    `
    )
    .get(taskId, userId) as TaskRow | undefined;

  return row ? mapTask(row) : null;
}

export function createTaskForUser(
  db: DatabaseSync,
  userId: string,
  input: CreateTaskInput
): TaskDTO {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO tasks (id, user_id, title, description, status, priority, due_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(
    id,
    userId,
    input.title,
    input.description ?? '',
    input.status ?? 'todo',
    input.priority ?? 'medium',
    input.dueDate ?? null,
    now,
    now
  );

  return {
    id,
    userId,
    title: input.title,
    description: input.description ?? '',
    status: input.status ?? 'todo',
    priority: input.priority ?? 'medium',
    dueDate: input.dueDate ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateTaskForUser(
  db: DatabaseSync,
  taskId: string,
  userId: string,
  input: UpdateTaskInput
): TaskDTO | null {
  const existing = findTaskByIdForUser(db, taskId, userId);
  if (!existing) {
    return null;
  }

  const nextTitle = input.title !== undefined ? input.title : existing.title;
  const nextDescription =
    input.description !== undefined ? input.description : existing.description;
  const nextStatus = input.status !== undefined ? input.status : existing.status;
  const nextPriority = input.priority !== undefined ? input.priority : existing.priority;
  const nextDueDate = input.dueDate !== undefined ? input.dueDate : existing.dueDate;
  const updatedAt = new Date().toISOString();

  const result = db
    .prepare(
      `
      UPDATE tasks
      SET title = ?, description = ?, status = ?, priority = ?, due_date = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `
    )
    .run(
      nextTitle,
      nextDescription,
      nextStatus,
      nextPriority,
      nextDueDate,
      updatedAt,
      taskId,
      userId
    );

  if (result.changes === 0) {
    return null;
  }

  return {
    ...existing,
    title: nextTitle,
    description: nextDescription,
    status: nextStatus,
    priority: nextPriority,
    dueDate: nextDueDate,
    updatedAt,
  };
}

export function deleteTaskForUser(
  db: DatabaseSync,
  taskId: string,
  userId: string
): boolean {
  const result = db
    .prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?')
    .run(taskId, userId);
  return result.changes > 0;
}

export function countTasksForUser(db: DatabaseSync, userId: string): number {
  const row = db
    .prepare('SELECT COUNT(*) as count FROM tasks WHERE user_id = ?')
    .get(userId) as { count: number };
  return row.count;
}
