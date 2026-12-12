import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  DEFAULT_CATEGORIES,
  type TaskDTO,
  type TaskPriority,
  type TaskStatus,
} from '../shared/types.ts';
import { createTaskSchema, updateTaskSchema } from '../shared/validation.ts';
import { formatTimestamp } from '../lib/format.ts';

interface TaskFormModalProps {
  open: boolean;
  editingTask: TaskDTO | null;
  defaultCategory?: string;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    description: string;
    category: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
  }) => Promise<void>;
}

export function TaskFormModal({
  open,
  editingTask,
  defaultCategory = 'Data Structures',
  onClose,
  onSave,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Data Structures');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setCategory(editingTask.category || 'General');
      setStatus(editingTask.status);
      setPriority(editingTask.priority);
      setDueDate(editingTask.dueDate ?? '');
    } else {
      setTitle('');
      setDescription('');
      setCategory(defaultCategory !== 'all' ? defaultCategory : 'Data Structures');
      setStatus('todo');
      setPriority('medium');
      setDueDate('');
    }
  }, [open, editingTask, defaultCategory]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const rawInput = {
      title,
      description,
      category,
      status,
      priority,
      dueDate: dueDate || null,
    };

    const schema = editingTask ? updateTaskSchema : createTaskSchema;
    const parsed = schema.safeParse(rawInput);

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || '');
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        title: parsed.data.title ?? title.trim(),
        description: parsed.data.description ?? description.trim(),
        category: parsed.data.category ?? category.trim(),
        status: parsed.data.status ?? status,
        priority: parsed.data.priority ?? priority,
        dueDate: parsed.data.dueDate ?? null,
      });
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save the task. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-zinc-200 rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <h2 id="task-modal-title" className="text-base font-semibold text-zinc-950">
            {editingTask ? 'Edit task' : 'New task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 -mr-2 text-zinc-500 hover:text-zinc-950 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
            >
              {errorMessage}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-sm font-medium text-zinc-900 mb-1.5"
            >
              Title
            </label>
            <input
              id="task-title"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Implement Red-Black Tree balancing"
              maxLength={140}
              aria-invalid={Boolean(fieldErrors.title)}
              className="w-full px-3.5 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-300 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
            />
            {fieldErrors.title && (
              <p className="mt-1.5 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="task-category"
              className="block text-sm font-medium text-zinc-900 mb-1.5"
            >
              Topic
            </label>
            <input
              id="task-category"
              type="text"
              list="clearlist-topic-options"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g., Data Structures, Java Programming"
              maxLength={48}
              aria-invalid={Boolean(fieldErrors.category)}
              className="w-full px-3.5 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-300 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
            />
            <datalist id="clearlist-topic-options">
              {DEFAULT_CATEGORIES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
            {fieldErrors.category && (
              <p className="mt-1.5 text-xs text-red-600">{fieldErrors.category}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-sm font-medium text-zinc-900 mb-1.5"
            >
              Description <span className="text-zinc-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add key concepts, code goals, or next steps..."
              maxLength={2000}
              aria-invalid={Boolean(fieldErrors.description)}
              className="w-full px-3.5 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-300 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20 resize-y"
            />
            {fieldErrors.description && (
              <p className="mt-1.5 text-xs text-red-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="task-status"
                className="block text-sm font-medium text-zinc-900 mb-1.5"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Completed</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="block text-sm font-medium text-zinc-900 mb-1.5"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="task-due-date"
                  className="block text-sm font-medium text-zinc-900"
                >
                  Due date
                </label>
                {dueDate && (
                  <button
                    type="button"
                    onClick={() => setDueDate('')}
                    className="text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-300 rounded-lg font-mono tabular-nums focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
              />
              {fieldErrors.dueDate && (
                <p className="mt-1.5 text-xs text-red-600">{fieldErrors.dueDate}</p>
              )}
            </div>
          </div>

          {editingTask && (
            <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 font-mono tabular-nums">
              <span>Created {formatTimestamp(editingTask.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span>Updated {formatTimestamp(editingTask.updatedAt)}</span>
            </div>
          )}

          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2.5 text-sm font-medium text-white bg-zinc-950 hover:bg-zinc-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              {submitting
                ? 'Saving...'
                : editingTask
                  ? 'Save changes'
                  : 'Create task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
