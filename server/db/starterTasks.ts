import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { TaskPriority, TaskStatus } from '../../src/shared/types.ts';

function addDaysIso(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

interface StarterTaskTemplate {
  title: string;
  description: string;
  category: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueOffsetDays: number | null;
}

const STARTER_TASKS: StarterTaskTemplate[] = [
  {
    title: 'Implement Binary Search Tree (Insert, Delete & In-Order Traversal)',
    description:
      'Build a generic BST with recursive and iterative traversal, height calculation, and edge-case tests for two-child node deletion.',
    category: 'Data Structures',
    status: 'in_progress',
    priority: 'high',
    dueOffsetDays: 1,
  },
  {
    title: 'Master Graph Traversals: BFS, DFS & Topological Sort',
    description:
      'Implement adjacency list representation, detect cycles in directed graphs, and practice Kahn’s topological ordering algorithm.',
    category: 'Data Structures',
    status: 'todo',
    priority: 'high',
    dueOffsetDays: 3,
  },
  {
    title: 'Build Min-Heap & Priority Queue from Scratch',
    description:
      'Write array-backed heapifyUp and heapifyDown operations in O(log n) time and test against k-th largest element benchmarks.',
    category: 'Data Structures',
    status: 'done',
    priority: 'medium',
    dueOffsetDays: -1,
  },
  {
    title: 'Java Streams, Lambdas & Optional Refactoring',
    description:
      'Refactor collection loops into expressive Stream pipelines using Collectors.groupingBy, flatMap, and null-safe Optional chains.',
    category: 'Java Programming',
    status: 'in_progress',
    priority: 'medium',
    dueOffsetDays: 2,
  },
  {
    title: 'Java Concurrency: ExecutorService & CompletableFuture',
    description:
      'Build a concurrent job coordinator with fixed thread pools, async stage composition, and graceful executor shutdown.',
    category: 'Java Programming',
    status: 'todo',
    priority: 'high',
    dueOffsetDays: 4,
  },
  {
    title: 'JVM Memory Model & Garbage Collection Study Notes',
    description:
      'Summarize stack frames vs heap regions, young/old generation promotion, and practical G1GC tuning flags.',
    category: 'Java Programming',
    status: 'todo',
    priority: 'low',
    dueOffsetDays: 7,
  },
  {
    title: 'Dynamic Programming: Memoization vs Tabulation Patterns',
    description:
      'Work through 0/1 knapsack, longest common subsequence, and coin change state transitions with rolling array optimization.',
    category: 'Algorithms',
    status: 'todo',
    priority: 'high',
    dueOffsetDays: 5,
  },
  {
    title: 'Design a Rate Limiter (Token Bucket & Sliding Window)',
    description:
      'Compare distributed sliding-window counters with local token buckets and document burst-handling trade-offs.',
    category: 'System Design',
    status: 'todo',
    priority: 'medium',
    dueOffsetDays: 6,
  },
  {
    title: 'SQL Indexing: B-Tree Composite Indexes & Query Plans',
    description:
      'Inspect EXPLAIN QUERY PLAN outputs on multi-column WHERE and ORDER BY clauses to eliminate full table scans.',
    category: 'Databases',
    status: 'done',
    priority: 'medium',
    dueOffsetDays: -2,
  },
];

export function insertStarterTasks(db: DatabaseSync): number {
  const insertStmt = db.prepare(`
    INSERT INTO tasks (id, title, description, category, status, priority, due_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const baseTime = Date.now();
  let inserted = 0;

  db.exec('BEGIN;');
  try {
    STARTER_TASKS.forEach((item, index) => {
      const timestamp = new Date(baseTime - (STARTER_TASKS.length - index) * 60_000).toISOString();
      const dueDate = item.dueOffsetDays === null ? null : addDaysIso(item.dueOffsetDays);
      insertStmt.run(
        crypto.randomUUID(),
        item.title,
        item.description,
        item.category,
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

export function ensureInitialStarterTasks(db: DatabaseSync): number {
  const flag = db
    .prepare("SELECT value FROM workspace_meta WHERE key = 'initial_seed_v2'")
    .get() as { value: string } | undefined;

  if (flag?.value === '1') {
    return 0;
  }

  const countRow = db.prepare('SELECT COUNT(*) as count FROM tasks').get() as {
    count: number;
  };

  let inserted = 0;
  if (countRow.count === 0) {
    inserted = insertStarterTasks(db);
  }

  db.prepare(
    "INSERT OR REPLACE INTO workspace_meta (key, value) VALUES ('initial_seed_v2', '1')"
  ).run();

  return inserted;
}
