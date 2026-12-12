import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { TaskPriority, TaskStatus } from '../../src/shared/types.ts';

function addDaysIso(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

interface SampleTaskTemplate {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueOffsetDays: number | null;
}

const SAMPLE_TASKS: SampleTaskTemplate[] = [
  {
    title: 'Finalize Q4 product roadmap milestones',
    description: 'Review engineering estimates, align on launch milestones, and share updated timeline with stakeholders.',
    status: 'in_progress',
    priority: 'high',
    dueOffsetDays: 1,
  },
  {
    title: 'Audit API authorization checks on task routes',
    description: 'Verify every endpoint filters by authenticated user ID and rejects malformed payloads.',
    status: 'todo',
    priority: 'high',
    dueOffsetDays: -1,
  },
  {
    title: 'Prepare weekly team sync agenda',
    description: 'Collect blockers from design and backend teams and list three key decisions needed.',
    status: 'todo',
    priority: 'medium',
    dueOffsetDays: 0,
  },
  {
    title: 'Refine onboarding checklist copy',
    description: 'Simplify account creation instructions and remove redundant steps from the setup guide.',
    status: 'todo',
    priority: 'low',
    dueOffsetDays: 5,
  },
  {
    title: 'Publish database backup verification notes',
    description: 'Confirm automated snapshot restore steps work cleanly and update team documentation.',
    status: 'done',
    priority: 'medium',
    dueOffsetDays: -3,
  },
];

export function insertStarterTasksForUser(db: DatabaseSync, userId: string): number {
  const insertStmt = db.prepare(`
    INSERT INTO tasks (id, user_id, title, description, status, priority, due_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const baseTime = Date.now();
  let inserted = 0;

  db.exec('BEGIN;');
  try {
    SAMPLE_TASKS.forEach((item, index) => {
      const timestamp = new Date(baseTime - (SAMPLE_TASKS.length - index) * 60_000).toISOString();
      const dueDate = item.dueOffsetDays === null ? null : addDaysIso(item.dueOffsetDays);
      insertStmt.run(
        crypto.randomUUID(),
        userId,
        item.title,
        item.description,
        item.status,
        item.priority,
        dueDate,
        timestamp,
        timestamp
      );
      inserted += 1;
    });
    db.exec('COMMIT;');
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }

  return inserted;
}
