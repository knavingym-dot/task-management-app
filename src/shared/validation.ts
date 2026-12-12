import { z } from 'zod';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export const TASK_SORTS = ['updated_desc', 'due_asc', 'due_desc', 'priority_desc'] as const;

const dueDateField = z
  .union([
    z.string().trim().regex(DATE_PATTERN, 'Due date must be in YYYY-MM-DD format.'),
    z.literal(''),
    z.null(),
  ])
  .transform((val) => {
    if (!val) return null;
    return val;
  })
  .optional();

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required.')
    .max(140, 'Title must be 140 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be 2,000 characters or fewer.')
    .optional()
    .default(''),
  category: z
    .string()
    .trim()
    .min(1, 'Topic is required.')
    .max(48, 'Topic must be 48 characters or fewer.')
    .optional()
    .default('General'),
  status: z.enum(TASK_STATUSES).optional().default('todo'),
  priority: z.enum(TASK_PRIORITIES).optional().default('medium'),
  dueDate: dueDateField,
});

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Task title is required.')
      .max(140, 'Title must be 140 characters or fewer.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description must be 2,000 characters or fewer.')
      .optional(),
    category: z
      .string()
      .trim()
      .min(1, 'Topic is required.')
      .max(48, 'Topic must be 48 characters or fewer.')
      .optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    dueDate: dueDateField,
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.category !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.dueDate !== undefined,
    { message: 'Provide at least one field to update.' }
  );

export const taskQuerySchema = z.object({
  status: z.enum(['all', ...TASK_STATUSES]).optional().default('all'),
  priority: z.enum(['all', ...TASK_PRIORITIES]).optional().default('all'),
  category: z.string().trim().max(48).optional().default('all'),
  sort: z.enum(TASK_SORTS).optional().default('updated_desc'),
  q: z.string().trim().max(100).optional().default(''),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskQueryInput = z.infer<typeof taskQuerySchema>;
