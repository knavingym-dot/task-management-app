import 'dotenv/config';
import { closeDb, getDb } from './connection.ts';
import { runMigrations } from './migrations.ts';
import { insertStarterTasks } from './starterTasks.ts';

const db = getDb();
runMigrations(db);

const countRow = db.prepare('SELECT COUNT(*) as count FROM tasks').get() as {
  count: number;
};

if (countRow.count === 0) {
  const inserted = insertStarterTasks(db);
  db.prepare(
    "INSERT OR REPLACE INTO workspace_meta (key, value) VALUES ('initial_seed_v2', '1')"
  ).run();
  console.log(`Seeded ${inserted} curated tasks (Data Structures, Java Programming, Algorithms, System Design, Databases).`);
} else {
  console.log(`Workspace already has ${countRow.count} tasks; skipping duplicate seed.`);
}

closeDb();
