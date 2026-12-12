export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskSortField = 'updated_desc' | 'due_asc' | 'due_desc';

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface TaskDTO {
  id: string;
  userId: string;
  title: string;
  description: string;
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
}

export interface TaskListResponse {
  tasks: TaskDTO[];
  summary: TaskSummary;
}
