import 'dotenv/config';
import { closeDb, getDb } from './connection.ts';
import { runMigrations } from './migrations.ts';

const db = getDb();
const applied = runMigrations(db);

if (applied.length === 0) {
  console.log('Database schema is already up to date.');
} else {
  console.log(`Applied migrations: ${applied.join(', ')}`);
}

closeDb();
