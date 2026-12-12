import 'dotenv/config';
import crypto from 'node:crypto';
import { closeDb, getDb } from './connection.ts';
import { runMigrations } from './migrations.ts';
import { hashPassword, insertStarterTasksForUser } from './securityAndSeeds.ts';

const DEMO_EMAIL = 'alex@clearlist.app';
const DEMO_NAME = 'Alex Rivera';
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'DemoPass123!';

const db = getDb();
runMigrations(db);

const existingUser = db
  .prepare('SELECT id FROM users WHERE email = ?')
  .get(DEMO_EMAIL) as { id: string } | undefined;

let userId: string;

if (existingUser) {
  userId = existingUser.id;
  console.log(`Demo user ${DEMO_EMAIL} already exists.`);
} else {
  userId = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, DEMO_NAME, DEMO_EMAIL, hashPassword(DEMO_PASSWORD), now);
  console.log(`Created demo user: ${DEMO_EMAIL}`);
}

const taskCountRow = db
  .prepare('SELECT COUNT(*) as count FROM tasks WHERE user_id = ?')
  .get(userId) as { count: number };

if (taskCountRow.count === 0) {
  const inserted = insertStarterTasksForUser(db, userId);
  console.log(`Seeded ${inserted} realistic sample tasks for ${DEMO_EMAIL}.`);
} else {
  console.log(`Demo user already has ${taskCountRow.count} tasks; skipping duplicate seed.`);
}

closeDb();
