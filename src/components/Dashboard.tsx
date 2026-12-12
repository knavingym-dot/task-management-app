import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  LogOut,
  Menu,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  TaskDTO,
  TaskPriority,
  TaskSortField,
  TaskStatus,
  TaskSummary,
  UserDTO,
} from '../shared/types.ts';
import { ApiError, authApi, tasksApi } from '../lib/api.ts';
import { DeleteConfirmModal } from './DeleteConfirmModal.tsx';
import { TaskFormModal } from './TaskFormModal.tsx';
import { TaskRow } from './TaskRow.tsx';

interface DashboardProps {
  user: UserDTO;
  onSignedOut: () => void;
}

type StatusFilter = 'all' | TaskStatus;
type PriorityFilter = 'all' | TaskPriority;

const EMPTY_SUMMARY: TaskSummary = {
  total: 0,
  todo: 0,
  inProgress: 0,
  done: 0,
  overdue: 0,
};

export function Dashboard({ user, onSignedOut }: DashboardProps) {
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [summary, setSummary] = useState<TaskSummary>(EMPTY_SUMMARY);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [sortBy, setSortBy] = useState<TaskSortField>('updated_desc');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDTO | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskDTO | null>(null);
  const [seedingStarter, setSeedingStarter] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const fetchTasks = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(true);
      }
      setErrorMessage(null);
      try {
        const data = await tasksApi.list({
          status: statusFilter,
          priority: priorityFilter,
          sort: sortBy,
          q: searchQuery,
        });
        setTasks(data.tasks);
        setSummary(data.summary);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onSignedOut();
          return;
        }
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to load your tasks.'
        );
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, priorityFilter, sortBy, searchQuery, onSignedOut]
  );

  useEffect(() => {
    void fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    const source = new EventSource('/api/tasks/stream');
    const handleSync = () => {
      void fetchTasks({ silent: true });
    };
    source.addEventListener('tasks_changed', handleSync);
    return () => {
      source.removeEventListener('tasks_changed', handleSync);
      source.close();
    };
  }, [fetchTasks]);

  async function handleSignOut() {
    try {
      await authApi.signOut();
    } finally {
      onSignedOut();
    }
  }

  async function handleSaveTask(payload: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
  }) {
    if (editingTask) {
      await tasksApi.update(editingTask.id, payload);
      showToast('Task updated');
    } else {
      await tasksApi.create(payload);
      showToast('Task created');
    }
    await fetchTasks({ silent: true });
  }

  async function handleToggleComplete(task: TaskDTO) {
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id ? { ...item, status: nextStatus } : item
      )
    );

    try {
      await tasksApi.update(task.id, { status: nextStatus });
      showToast(nextStatus === 'done' ? 'Task marked complete' : 'Task reopened');
      await fetchTasks({ silent: true });
    } catch (err) {
      await fetchTasks({ silent: true });
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update task status.'
      );
    }
  }

  async function handleDeleteTask(task: TaskDTO) {
    try {
      await tasksApi.remove(task.id);
      setDeletingTask(null);
      showToast('Task deleted');
      await fetchTasks({ silent: true });
    } catch (err) {
      setDeletingTask(null);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to delete task.'
      );
    }
  }

  async function handleLoadStarterTasks() {
    setSeedingStarter(true);
    setErrorMessage(null);
    try {
      await tasksApi.seedStarter();
      showToast('Added 5 starter tasks');
      await fetchTasks({ silent: true });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load starter tasks.'
      );
    } finally {
      setSeedingStarter(false);
    }
  }

  const hasActiveFilters =
    statusFilter !== 'all' || priorityFilter !== 'all' || searchQuery.trim().length > 0;

  function clearFilters() {
    setStatusFilter('all');
    setPriorityFilter('all');
    setSearchQuery('');
  }

  const viewTitle = useMemo(() => {
    switch (statusFilter) {
      case 'todo':
        return 'To Do';
      case 'in_progress':
        return 'In Progress';
      case 'done':
        return 'Completed';
      default:
        return 'All Tasks';
    }
  }, [statusFilter]);

  const statusNavItems: Array<{
    id: StatusFilter;
    label: string;
    count: number;
  }> = [
    { id: 'all', label: 'All Tasks', count: summary.total },
    { id: 'todo', label: 'To Do', count: summary.todo },
    { id: 'in_progress', label: 'In Progress', count: summary.inProgress },
    { id: 'done', label: 'Completed', count: summary.done },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-5 bg-zinc-50/70">
      <div>
        <div className="flex items-center justify-between mb-8">
          <span className="text-lg font-semibold tracking-tight text-zinc-950 whitespace-nowrap">
            Clearlist
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 -mr-2 text-zinc-500 hover:text-zinc-950 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Task views" className="space-y-1">
          {statusNavItems.map((item) => {
            const active = statusFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setStatusFilter(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-zinc-950 font-medium border border-zinc-200'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80 border border-transparent'
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono tabular-nums text-xs text-zinc-500">
                  {item.count}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="mt-8 pt-6 border-t border-zinc-200">
          <p className="px-3 mb-2 text-xs font-medium text-zinc-500">
            Priority filter
          </p>
          <div className="space-y-1">
            {(['all', 'high', 'medium', 'low'] as const).map((level) => {
              const active = priorityFilter === level;
              const label =
                level === 'all'
                  ? 'Any priority'
                  : `${level.charAt(0).toUpperCase()}${level.slice(1)} priority`;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => {
                    setPriorityFilter(level);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-zinc-200/60 text-zinc-950 font-medium'
                      : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pt-6 border-t border-zinc-200">
        <div className="mb-3 px-1">
          <p className="text-sm font-medium text-zinc-950 truncate">{user.name}</p>
          <p className="text-xs text-zinc-500 truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-zinc-700 hover:text-zinc-950 bg-white border border-zinc-200 hover:bg-zinc-100/60 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-zinc-950 lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden lg:block border-r border-zinc-200 min-h-screen">
        {sidebarContent}
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-zinc-950/30"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="w-72 max-w-[85vw] h-full bg-white border-r border-zinc-200">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-zinc-200 px-4 py-3.5 sm:px-8">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 -ml-2 text-zinc-700 hover:text-zinc-950 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-950 truncate">
                {viewTitle}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" />
              <span>New Task</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="max-w-5xl mx-auto space-y-6">
            <section
              aria-label="Task summary"
              className="border border-zinc-200 rounded-lg bg-white grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200"
            >
              <div className="p-4">
                <p className="text-xs text-zinc-500">Total tasks</p>
                <p className="mt-1 text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
                  {summary.total}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-zinc-500">To Do</p>
                <p className="mt-1 text-2xl font-semibold text-zinc-950 font-mono tabular-nums">
                  {summary.todo}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-zinc-500">In Progress</p>
                <p className="mt-1 text-2xl font-semibold text-blue-700 font-mono tabular-nums">
                  {summary.inProgress}
                </p>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-zinc-500">Completed</p>
                  {summary.overdue > 0 && (
                    <span className="text-xs text-red-600 font-medium font-mono tabular-nums">
                      {summary.overdue} overdue
                    </span>
                  )}
                </div>
                <p className="mt-1 text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
                  {summary.done}
                </p>
              </div>
            </section>

            <section
              aria-label="Filter and sort controls"
              className="flex flex-col md:flex-row md:items-center gap-3"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks by title or notes..."
                  aria-label="Search tasks"
                  className="w-full pl-10 pr-4 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-200 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  className="px-3 py-2.5 text-sm text-zinc-900 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="all">All statuses</option>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Completed</option>
                </select>

                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
                  className="px-3 py-2.5 text-sm text-zinc-900 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="all">All priorities</option>
                  <option value="high">High priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="low">Low priority</option>
                </select>

                <select
                  aria-label="Sort tasks"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as TaskSortField)}
                  className="px-3 py-2.5 text-sm text-zinc-900 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="updated_desc">Recently updated</option>
                  <option value="due_asc">Due date (earliest)</option>
                  <option value="due_desc">Due date (latest)</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-3 py-2.5 text-sm text-zinc-600 hover:text-zinc-950 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
                  >
                    Clear
                  </button>
                )}
              </div>
            </section>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchTasks()}
                  className="px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 hover:bg-red-100/60 rounded-md whitespace-nowrap shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            <section aria-label="Task list">
              {loading ? (
                <div className="border border-zinc-200 rounded-lg divide-y divide-zinc-200 bg-white">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="px-5 py-4 flex items-start gap-3 animate-pulse">
                      <div className="w-5 h-5 rounded-full bg-zinc-200 mt-0.5 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-zinc-200 rounded w-1/3" />
                        <div className="h-3 bg-zinc-100 rounded w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : tasks.length === 0 ? (
                <div className="border border-zinc-200 rounded-lg bg-white px-6 py-14 text-center">
                  <h2 className="text-base font-semibold text-zinc-950">
                    {summary.total === 0
                      ? 'No tasks in your workspace yet'
                      : 'No tasks match your filters'}
                  </h2>
                  <p className="mt-1.5 text-sm text-zinc-600 max-w-md mx-auto">
                    {summary.total === 0
                      ? 'Create your first task to start tracking priorities and due dates, or load five sample tasks to explore the workspace.'
                      : 'Try adjusting your search term, status filter, or priority filter to see your other tasks.'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {summary.total === 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTask(null);
                            setFormOpen(true);
                          }}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Create first task</span>
                        </button>
                        <button
                          type="button"
                          disabled={seedingStarter}
                          onClick={handleLoadStarterTasks}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>
                            {seedingStarter ? 'Loading samples...' : 'Load sample tasks'}
                          </span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="px-4 py-2.5 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <ul className="border border-zinc-200 rounded-lg divide-y divide-zinc-200 bg-white">
                  {tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      onToggleComplete={handleToggleComplete}
                      onEdit={(selected) => {
                        setEditingTask(selected);
                        setFormOpen(true);
                      }}
                      onRequestDelete={(selected) => setDeletingTask(selected)}
                    />
                  ))}
                </ul>
              )}
            </section>
          </div>
        </main>
      </div>

      <TaskFormModal
        open={formOpen}
        editingTask={editingTask}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
      />

      <DeleteConfirmModal
        task={deletingTask}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 text-sm font-medium text-zinc-950 bg-white border border-zinc-200 rounded-lg shadow-md"
        >
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
