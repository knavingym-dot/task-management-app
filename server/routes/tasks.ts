import { Router } from 'express';
import {
  createTaskSchema,
  taskQuerySchema,
  updateTaskSchema,
} from '../../src/shared/validation.ts';
import { getDb } from '../db/connection.ts';
import {
  countTasksForUser,
  createTaskForUser,
  deleteTaskForUser,
  findTaskByIdForUser,
  getTaskSummaryForUser,
  listTasksForUser,
  updateTaskForUser,
} from '../db/repositories.ts';
import { insertStarterTasksForUser } from '../db/securityAndSeeds.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { taskRealtimeHub } from '../realtime/hub.ts';

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

tasksRouter.get('/stream', (req: AuthenticatedRequest, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).end();
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const unsubscribe = taskRealtimeHub.subscribe(user.id, res);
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

tasksRouter.get('/', (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const parsedQuery = taskQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    res.status(400).json({ error: 'Invalid filter or sort parameters.' });
    return;
  }

  const db = getDb();
  const tasks = listTasksForUser(db, user.id, parsedQuery.data);
  const summary = getTaskSummaryForUser(db, user.id);

  res.json({ tasks, summary });
});

tasksRouter.get('/:id', (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const taskId = String(req.params.id || '').trim();
  if (!taskId) {
    res.status(400).json({ error: 'Task ID is required.' });
    return;
  }

  const db = getDb();
  const task = findTaskByIdForUser(db, taskId, user.id);
  if (!task) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  res.json({ task });
});

tasksRouter.post('/', (req: AuthenticatedRequest, res) => {
  const user = req.user!;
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
  const task = createTaskForUser(db, user.id, parsed.data);

  taskRealtimeHub.publishToUser(user.id, {
    type: 'tasks_changed',
    action: 'created',
    taskId: task.id,
    timestamp: task.updatedAt,
  });

  res.status(201).json({ task });
});

tasksRouter.post('/seed-starter', (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const db = getDb();

  const existingCount = countTasksForUser(db, user.id);
  if (existingCount > 0) {
    res.status(409).json({
      error: 'Starter tasks can only be loaded when your workspace has no tasks yet.',
    });
    return;
  }

  const inserted = insertStarterTasksForUser(db, user.id);

  taskRealtimeHub.publishToUser(user.id, {
    type: 'tasks_changed',
    action: 'seeded',
    timestamp: new Date().toISOString(),
  });

  res.status(201).json({ inserted });
});

tasksRouter.patch('/:id', (req: AuthenticatedRequest, res) => {
  const user = req.user!;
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
  const updated = updateTaskForUser(db, taskId, user.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  taskRealtimeHub.publishToUser(user.id, {
    type: 'tasks_changed',
    action: 'updated',
    taskId: updated.id,
    timestamp: updated.updatedAt,
  });

  res.json({ task: updated });
});

tasksRouter.delete('/:id', (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const taskId = String(req.params.id || '').trim();
  if (!taskId) {
    res.status(400).json({ error: 'Task ID is required.' });
    return;
  }

  const db = getDb();
  const deleted = deleteTaskForUser(db, taskId, user.id);
  if (!deleted) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  taskRealtimeHub.publishToUser(user.id, {
    type: 'tasks_changed',
    action: 'deleted',
    taskId,
    timestamp: new Date().toISOString(),
  });

  res.json({ ok: true, id: taskId });
});
