export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskSortField = 'updated_desc' | 'due_asc' | 'due_desc' | 'priority_desc';

export const DEFAULT_CATEGORIES = [
  'Data Structures',
  'Java Programming',
  'System Architecture',
  'Cloud & DevOps',
  'Database Engineering',
  'Product & Career',
] as const;

export interface TaskDTO {
  id: string;
  title: string;
  description: string;
  category: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskSummary {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  overdue: number;
  highPriorityOpen: number;
  categories: Array<{ name: string; count: number }>;
  priorities: {
    high: number;
    medium: number;
    low: number;
  };
}

export interface TaskListResponse {
  tasks: TaskDTO[];
  summary: TaskSummary;
}
