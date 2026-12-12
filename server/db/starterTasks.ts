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
    .prepare("SELECT value FROM workspace_meta WHERE key = 'initial_seed_v4'")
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
    "INSERT OR REPLACE INTO workspace_meta (key, value) VALUES ('initial_seed_v4', '1')"
  ).run();

  return inserted;
}
