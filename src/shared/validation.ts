import { z } from 'zod';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export const TASK_SORTS = ['updated_desc', 'due_asc', 'due_desc'] as const;

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be 80 characters or fewer.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160, 'Email must be 160 characters or fewer.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160, 'Email must be 160 characters or fewer.'),
  password: z
    .string()
    .min(1, 'Password is required.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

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
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    dueDate: dueDateField,
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.dueDate !== undefined,
    { message: 'Provide at least one field to update.' }
  );

export const taskQuerySchema = z.object({
  status: z.enum(['all', ...TASK_STATUSES]).optional().default('all'),
  priority: z.enum(['all', ...TASK_PRIORITIES]).optional().default('all'),
  sort: z.enum(TASK_SORTS).optional().default('updated_desc'),
  q: z.string().trim().max(100).optional().default(''),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskQueryInput = z.infer<typeof taskQuerySchema>;
