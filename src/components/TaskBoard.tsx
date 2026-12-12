import { CheckCircle2, Circle, Clock, Pencil, Trash2 } from 'lucide-react';
import type { TaskDTO, TaskStatus } from '../shared/types.ts';
import {
  formatDueDate,
  formatPriorityLabel,
  isTaskOverdue,
} from '../lib/format.ts';

interface TaskBoardProps {
  tasks: TaskDTO[];
  onStatusChange: (task: TaskDTO, status: TaskStatus) => void;
  onEdit: (task: TaskDTO) => void;
  onRequestDelete: (task: TaskDTO) => void;
}

const COLUMNS: Array<{ status: TaskStatus; title: string }> = [
  { status: 'todo', title: 'To Do' },
  { status: 'in_progress', title: 'In Progress' },
  { status: 'done', title: 'Completed' },
];

export function TaskBoard({
  tasks,
  onStatusChange,
  onEdit,
  onRequestDelete,
}: TaskBoardProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((item) => item.status === col.status);
        return (
          <div
            key={col.status}
            className="border border-zinc-200 rounded-lg bg-zinc-50/50 overflow-hidden"
          >
            <div className="px-4 py-3 bg-white border-b border-zinc-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {col.status === 'done' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : col.status === 'in_progress' ? (
                  <Clock className="w-4 h-4 text-blue-600" />
                ) : (
                  <Circle className="w-4 h-4 text-zinc-400" />
                )}
                <h2 className="text-sm font-semibold text-zinc-950">{col.title}</h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-zinc-500">
                {colTasks.length}
              </span>
            </div>

            {colTasks.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-zinc-400">
                No {col.title.toLowerCase()} tasks
              </div>
            ) : (
              <ul className="divide-y divide-zinc-200 bg-white">
                {colTasks.map((task) => {
                  const isDone = task.status === 'done';
                  const overdue = isTaskOverdue(task.dueDate, task.status);
                  return (
                    <li
                      key={task.id}
                      className="p-4 hover:bg-zinc-50/75 transition-colors space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(task)}
                          className="text-left text-sm font-medium leading-snug text-zinc-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                        >
                          <span className={isDone ? 'line-through text-zinc-400' : ''}>
                            {task.title}
                          </span>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0 -mt-1 -mr-1">
                          <button
                            type="button"
                            onClick={() => onEdit(task)}
                            aria-label={`Edit "${task.title}"`}
                            className="p-1.5 text-zinc-400 hover:text-zinc-950 rounded"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(task)}
                            aria-label={`Delete "${task.title}"`}
                            className="p-1.5 text-zinc-400 hover:text-red-600 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {task.description && (
                        <p className="text-xs text-zinc-600 line-clamp-2 leading-relaxed">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                        <span className="font-medium text-zinc-700">{task.category}</span>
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
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-mono tabular-nums ${
                                overdue ? 'text-red-600 font-medium' : 'text-zinc-500'
                              }`}
                            >
                              {overdue ? `Overdue · ${formatDueDate(task.dueDate)}` : formatDueDate(task.dueDate)}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="pt-1">
                        <select
                          aria-label={`Move "${task.title}" to status`}
                          value={task.status}
                          onChange={(e) =>
                            onStatusChange(task, e.target.value as TaskStatus)
                          }
                          className="w-full px-2.5 py-1.5 text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Completed</option>
                        </select>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
