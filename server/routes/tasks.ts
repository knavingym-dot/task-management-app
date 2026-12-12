import { Router } from 'express';
import {
  createTaskSchema,
  taskQuerySchema,
  updateTaskSchema,
} from '../../src/shared/validation.ts';
import { getDb } from '../db/connection.ts';
import {
  clearAllTasks,
  countTasks,
  createTask,
  deleteTask,
  findTaskById,
  getTaskSummary,
  listTasks,
  updateTask,
} from '../db/repositories.ts';
import { insertStarterTasks } from '../db/starterTasks.ts';
import { taskRealtimeHub } from '../realtime/hub.ts';

export const tasksRouter = Router();

tasksRouter.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const unsubscribe = taskRealtimeHub.subscribe(res);
  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      // Ignore write failures on closed streams.
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

tasksRouter.get('/', (req, res) => {
  const parsedQuery = taskQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    res.status(400).json({ error: 'Invalid filter or sort parameters.' });
    return;
  }

  const db = getDb();
  const tasks = listTasks(db, parsedQuery.data);
  const summary = getTaskSummary(db);

  res.json({ tasks, summary });
});

tasksRouter.get('/:id', (req, res) => {
  const taskId = String(req.params.id || '').trim();
  if (!taskId) {
    res.status(400).json({ error: 'Task ID is required.' });
    return;
  }

  const db = getDb();
  const task = findTaskById(db, taskId);
  if (!task) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  res.json({ task });
});

tasksRouter.post('/', (req, res) => {
  const parsed = createTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Invalid task payload.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  const task = createTask(db, parsed.data);

  taskRealtimeHub.publish({
    type: 'tasks_changed',
    action: 'created',
    taskId: task.id,
    timestamp: task.updatedAt,
  });

  res.status(201).json({ task });
});

tasksRouter.post('/seed-starter', (_req, res) => {
  const db = getDb();
  const existingCount = countTasks(db);
  if (existingCount > 0) {
    res.status(409).json({
      error: 'Starter tasks can only be loaded when the task list is empty.',
    });
    return;
  }

  const inserted = insertStarterTasks(db);
  db.prepare(
    "INSERT OR REPLACE INTO workspace_meta (key, value) VALUES ('initial_seed_v4', '1')"
  ).run();

  taskRealtimeHub.publish({
    type: 'tasks_changed',
    action: 'seeded',
    timestamp: new Date().toISOString(),
  });

  res.status(201).json({ inserted });
});

tasksRouter.patch('/:id', (req, res) => {
  const taskId = String(req.params.id || '').trim();
  if (!taskId) {
    res.status(400).json({ error: 'Task ID is required.' });
    return;
  }

  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Invalid task update payload.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  const updated = updateTask(db, taskId, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  taskRealtimeHub.publish({
    type: 'tasks_changed',
    action: 'updated',
    taskId: updated.id,
    timestamp: updated.updatedAt,
  });

  res.json({ task: updated });
});

tasksRouter.delete('/', (_req, res) => {
  const db = getDb();
  const removed = clearAllTasks(db);

  taskRealtimeHub.publish({
    type: 'tasks_changed',
    action: 'deleted',
    timestamp: new Date().toISOString(),
  });

  res.json({ ok: true, removed });
});

tasksRouter.delete('/:id', (req, res) => {
  const taskId = String(req.params.id || '').trim();
  if (!taskId) {
    res.status(400).json({ error: 'Task ID is required.' });
    return;
  }

  const db = getDb();
  const deleted = deleteTask(db, taskId);
  if (!deleted) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  taskRealtimeHub.publish({
    type: 'tasks_changed',
    action: 'deleted',
    taskId,
    timestamp: new Date().toISOString(),
  });

  res.json({ ok: true, id: taskId });
});
