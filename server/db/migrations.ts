import type { DatabaseSync } from 'node:sqlite';

interface Migration {
  id: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    id: '001_initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK(status IN ('todo', 'in_progress', 'done')),
        priority TEXT NOT NULL CHECK(priority IN ('low', 'medium', 'high')),
        due_date TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    id: '002_workspace_tasks',
    sql: `
      DROP TABLE IF EXISTS tasks;
      DROP TABLE IF EXISTS users;

      CREATE TABLE IF NOT EXISTS workspace_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'General',
        status TEXT NOT NULL CHECK(status IN ('todo', 'in_progress', 'done')),
        priority TEXT NOT NULL CHECK(priority IN ('low', 'medium', 'high')),
        due_date TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tasks_updated
        ON tasks(updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_tasks_status
        ON tasks(status);

      CREATE INDEX IF NOT EXISTS idx_tasks_category
        ON tasks(category);

      CREATE INDEX IF NOT EXISTS idx_tasks_due
        ON tasks(due_date);
    `,
  },
  {
    id: '003_professional_topics_refresh',
    sql: `
      DELETE FROM tasks;
      DELETE FROM workspace_meta WHERE key = 'initial_seed_v2';
    `,
  },
  {
    id: '004_starter_tasks_refresh',
    sql: `
      DELETE FROM tasks;
      DELETE FROM workspace_meta WHERE key IN ('initial_seed_v2', 'initial_seed_v3');
    `,
  },
];

export function runMigrations(db: DatabaseSync): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedStmt = db.prepare('SELECT id FROM schema_migrations');
  const appliedRows = appliedStmt.all() as Array<{ id: string }>;
  const appliedSet = new Set(appliedRows.map((row) => row.id));

  const newlyApplied: string[] = [];
  const insertMigration = db.prepare(
    'INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)'
  );

  for (const migration of MIGRATIONS) {
    if (appliedSet.has(migration.id)) {
      continue;
    }

    db.exec('BEGIN;');
    try {
      db.exec(migration.sql);
      insertMigration.run(migration.id, new Date().toISOString());
      db.exec('COMMIT;');
      newlyApplied.push(migration.id);
    } catch (error) {
      db.exec('ROLLBACK;');
      throw error;
    }
  }

  return newlyApplied;
}
