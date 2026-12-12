import { CheckCircle2, Circle, Clock, Pencil, Trash2 } from 'lucide-react';
import type { TaskDTO } from '../shared/types.ts';
import {
  formatDueDate,
  formatPriorityLabel,
  formatStatusLabel,
  formatTimestamp,
  isTaskOverdue,
} from '../lib/format.ts';

interface TaskRowProps {
  task: TaskDTO;
  onToggleComplete: (task: TaskDTO) => void;
  onEdit: (task: TaskDTO) => void;
  onRequestDelete: (task: TaskDTO) => void;
}

export function TaskRow({
  task,
  onToggleComplete,
  onEdit,
  onRequestDelete,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  const overdue = isTaskOverdue(task.dueDate, task.status);

  return (
    <li className="group px-4 py-3.5 sm:px-5 hover:bg-zinc-50/75 transition-colors flex items-start gap-3">
      <button
        type="button"
        onClick={() => onToggleComplete(task)}
        aria-label={isDone ? `Mark "${task.title}" as incomplete` : `Mark "${task.title}" as complete`}
        className="mt-0.5 -ml-1.5 p-2 rounded-md text-zinc-400 hover:text-zinc-900 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        {isDone ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
        ) : task.status === 'in_progress' ? (
          <Clock className="w-5 h-5 text-blue-600" />
        ) : (
          <Circle className="w-5 h-5 text-zinc-400" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onEdit(task)}
            className="text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            <h3
              className={`text-sm font-medium leading-snug break-words ${
                isDone ? 'line-through text-zinc-400' : 'text-zinc-950'
              }`}
            >
              {task.title}
            </h3>
          </button>

          <div className="flex items-center gap-1 shrink-0 -mt-1 -mr-1">
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Edit "${task.title}"`}
              className="p-2 text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(task)}
              aria-label={`Delete "${task.title}"`}
              className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {task.description && (
          <p
            className={`mt-1 text-sm leading-relaxed line-clamp-2 ${
              isDone ? 'text-zinc-400' : 'text-zinc-600'
            }`}
          >
            {task.description}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500">
          <span
            className={
              isDone
                ? 'text-emerald-700 font-medium'
                : task.status === 'in_progress'
                  ? 'text-blue-700 font-medium'
                  : 'text-zinc-600 font-medium'
            }
          >
            {formatStatusLabel(task.status)}
          </span>

          <span aria-hidden="true">·</span>

          <span
            className={
              task.priority === 'high' && !isDone
                ? 'text-amber-700 font-medium'
                : 'text-zinc-500'
            }
          >
            {formatPriorityLabel(task.priority)}
          </span>

          <span aria-hidden="true">·</span>

          <span
            className={`font-mono tabular-nums ${
              overdue ? 'text-red-600 font-medium' : 'text-zinc-500'
            }`}
          >
            {overdue ? `Overdue · ${formatDueDate(task.dueDate)}` : formatDueDate(task.dueDate)}
          </span>

          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>

          <span className="hidden sm:inline font-mono tabular-nums text-zinc-400">
            Updated {formatTimestamp(task.updatedAt)}
          </span>
        </div>
      </div>
    </li>
  );
}
