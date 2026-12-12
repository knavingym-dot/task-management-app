import { Check, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type { TaskDTO, TaskStatus } from '../shared/types.ts';
import {
  formatDueDate,
  formatPriorityLabel,
  formatStatusLabel,
  isTaskOverdue,
} from '../lib/format.ts';

interface TaskRowProps {
  task: TaskDTO;
  onToggleComplete: (task: TaskDTO) => void;
  onStatusChange: (task: TaskDTO, status: TaskStatus) => void;
  onEdit: (task: TaskDTO) => void;
  onRequestDelete: (task: TaskDTO) => void;
}

export function TaskRow({
  task,
  onToggleComplete,
  onStatusChange,
  onEdit,
  onRequestDelete,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  const overdue = isTaskOverdue(task.dueDate, task.status);

  const priorityTone = isDone
    ? 'text-zinc-400'
    : task.priority === 'high'
      ? 'text-red-600 font-medium'
      : task.priority === 'medium'
        ? 'text-amber-700 font-medium'
        : 'text-emerald-700 font-medium';

  return (
    <li className="px-5 py-4 hover:bg-zinc-50/70 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onEdit(task)}
          className="text-left block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <h3
            className={`text-sm font-medium leading-snug break-words ${
              isDone ? 'line-through text-zinc-400' : 'text-zinc-950'
            }`}
          >
            {task.title}
          </h3>
        </button>

        {task.description && (
          <p
            className={`mt-1 text-xs leading-relaxed line-clamp-1 ${
              isDone ? 'text-zinc-400' : 'text-zinc-500'
            }`}
          >
            {task.description}
          </p>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
          <span className={priorityTone}>{formatPriorityLabel(task.priority)}</span>

          <span aria-hidden="true">·</span>

          <span className="text-zinc-700 font-medium">{task.category}</span>

          <span aria-hidden="true">·</span>

          <span
            className={
              isDone
                ? 'text-emerald-700 font-medium'
                : task.status === 'in_progress'
                  ? 'text-blue-700 font-medium'
                  : 'text-zinc-500'
            }
          >
            {formatStatusLabel(task.status)}
          </span>

          {task.dueDate && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`font-mono tabular-nums ${
                  overdue ? 'text-red-600 font-medium' : 'text-zinc-500'
                }`}
              >
                {overdue
                  ? `Overdue · ${formatDueDate(task.dueDate)}`
                  : `Due ${formatDueDate(task.dueDate)}`}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <select
          aria-label={`Status for "${task.title}"`}
          value={task.status}
          onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
          className="hidden md:block px-2.5 py-1.5 text-xs text-zinc-600 bg-white border border-zinc-200 hover:border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 cursor-pointer"
        >
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Completed</option>
        </select>

        <button
          type="button"
          onClick={() => onToggleComplete(task)}
          aria-label={
            isDone
              ? `Reopen "${task.title}"`
              : `Mark "${task.title}" as complete`
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            isDone
              ? 'text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 border border-zinc-200'
              : 'text-white bg-blue-600 hover:bg-blue-700 border border-blue-600'
          }`}
        >
          {isDone ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen</span>
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Complete</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label={`Edit "${task.title}"`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Pencil className="w-3.5 h-3.5 text-zinc-500" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={() => onRequestDelete(task)}
          aria-label={`Delete "${task.title}"`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-white border border-zinc-200 hover:bg-red-50 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </button>
      </div>
    </li>
  );
}
