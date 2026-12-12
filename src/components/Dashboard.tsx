import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  LayoutGrid,
  List,
  Menu,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_CATEGORIES,
  type TaskDTO,
  type TaskPriority,
  type TaskSortField,
  type TaskStatus,
  type TaskSummary,
} from '../shared/types.ts';
import { tasksApi } from '../lib/api.ts';
import { DeleteConfirmModal } from './DeleteConfirmModal.tsx';
import { TaskBoard } from './TaskBoard.tsx';
import { TaskFormModal } from './TaskFormModal.tsx';
import { TaskRow } from './TaskRow.tsx';

type StatusFilter = 'all' | TaskStatus;
type PriorityFilter = 'all' | TaskPriority;
type ViewMode = 'list' | 'board';

const EMPTY_SUMMARY: TaskSummary = {
  total: 0,
  todo: 0,
  inProgress: 0,
  done: 0,
  overdue: 0,
  categories: [],
};

export function Dashboard() {
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [summary, setSummary] = useState<TaskSummary>(EMPTY_SUMMARY);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<TaskSortField>('updated_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState('Data Structures');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickAdding, setQuickAdding] = useState(false);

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
          category: categoryFilter,
          sort: sortBy,
          q: searchQuery,
        });
        setTasks(data.tasks);
        setSummary(data.summary);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to load your tasks.'
        );
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, priorityFilter, categoryFilter, sortBy, searchQuery]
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

  async function handleQuickAdd(event: FormEvent) {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || quickAdding) return;

    setQuickAdding(true);
    setErrorMessage(null);
    try {
      await tasksApi.create({
        title: trimmed,
        description: '',
        category: quickCategory,
        priority: quickPriority,
        status: statusFilter === 'done' ? 'todo' : statusFilter === 'in_progress' ? 'in_progress' : 'todo',
        dueDate: null,
      });
      setQuickTitle('');
      showToast('Task added');
      await fetchTasks({ silent: true });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to add task.'
      );
    } finally {
      setQuickAdding(false);
    }
  }

  async function handleSaveTask(payload: {
    title: string;
    description: string;
    category: string;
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

  async function handleStatusChange(task: TaskDTO, nextStatus: TaskStatus) {
    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id ? { ...item, status: nextStatus } : item
      )
    );

    try {
      await tasksApi.update(task.id, { status: nextStatus });
      showToast(
        nextStatus === 'done'
          ? 'Task marked complete'
          : nextStatus === 'in_progress'
            ? 'Moved to In Progress'
            : 'Moved to To Do'
      );
      await fetchTasks({ silent: true });
    } catch (err) {
      await fetchTasks({ silent: true });
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update task status.'
      );
    }
  }

  async function handleToggleComplete(task: TaskDTO) {
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    await handleStatusChange(task, nextStatus);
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
      showToast('Loaded Data Structures & Java sample tasks');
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
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    categoryFilter !== 'all' ||
    searchQuery.trim().length > 0;

  function clearFilters() {
    setStatusFilter('all');
    setPriorityFilter('all');
    setCategoryFilter('all');
    setSearchQuery('');
  }

  const availableCategories = useMemo(() => {
    const names = new Set<string>(DEFAULT_CATEGORIES);
    for (const c of summary.categories) {
      names.add(c.name);
    }
    return Array.from(names);
  }, [summary.categories]);

  const viewTitle = useMemo(() => {
    if (categoryFilter !== 'all') {
      return categoryFilter;
    }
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
  }, [statusFilter, categoryFilter]);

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
      <div className="space-y-7">
        <div className="flex items-center justify-between">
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
            const active = statusFilter === item.id && categoryFilter === 'all';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setStatusFilter(item.id);
                  setCategoryFilter('all');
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

        <div className="pt-5 border-t border-zinc-200">
          <p className="px-3 mb-2 text-xs font-medium text-zinc-500">
            Topics
          </p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                categoryFilter === 'all'
                  ? 'bg-zinc-200/60 text-zinc-950 font-medium'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
              }`}
            >
              <span>All topics</span>
              <span className="font-mono tabular-nums text-xs text-zinc-500">
                {summary.total}
              </span>
            </button>
            {summary.categories.map((cat) => {
              const active = categoryFilter === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat.name);
                    setQuickCategory(cat.name);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-white text-zinc-950 font-medium border border-zinc-200'
                      : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80 border border-transparent'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="font-mono tabular-nums text-xs text-zinc-500 ml-2">
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-5 border-t border-zinc-200">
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

      <div className="pt-5 border-t border-zinc-200 px-1 text-xs text-zinc-500">
        <span>Minimalist Task Workspace</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-zinc-950 lg:grid lg:grid-cols-[252px_1fr]">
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
          <aside className="w-72 max-w-[85vw] h-full bg-white border-r border-zinc-200 overflow-y-auto">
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
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-950 truncate">
                  {viewTitle}
                </h1>
              </div>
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

            <form
              onSubmit={handleQuickAdd}
              className="border border-zinc-200 rounded-lg bg-white p-2 flex flex-col sm:flex-row sm:items-center gap-2"
            >
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Quick add a task (e.g., Implement Dijkstra's shortest path)..."
                aria-label="Quick add task title"
                maxLength={140}
                className="flex-1 min-w-0 px-3 py-2 text-sm text-zinc-950 bg-transparent placeholder:text-zinc-400 focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0 px-1 sm:px-0">
                <select
                  aria-label="Quick add topic"
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value)}
                  className="px-2.5 py-2 text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-950"
                >
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Quick add priority"
                  value={quickPriority}
                  onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                  className="px-2.5 py-2 text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-950"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <button
                  type="submit"
                  disabled={quickAdding || !quickTitle.trim()}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {quickAdding ? 'Adding...' : 'Add'}
                </button>
              </div>
            </form>

            <section
              aria-label="Filter, sort, and layout controls"
              className="flex flex-col lg:flex-row lg:items-center gap-3"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks, topics, or notes..."
                  aria-label="Search tasks"
                  className="w-full pl-10 pr-4 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-200 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filter by topic"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2.5 text-sm text-zinc-900 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="all">All topics</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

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
                  aria-label="Sort tasks"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as TaskSortField)}
                  className="px-3 py-2.5 text-sm text-zinc-900 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="updated_desc">Recently updated</option>
                  <option value="priority_desc">Priority (high first)</option>
                  <option value="due_asc">Due date (earliest)</option>
                  <option value="due_desc">Due date (latest)</option>
                </select>

                <div
                  role="group"
                  aria-label="View layout"
                  className="inline-flex items-center p-1 bg-zinc-100 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    aria-pressed={viewMode === 'list'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      viewMode === 'list'
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('board')}
                    aria-label="Board view"
                    aria-pressed={viewMode === 'board'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      viewMode === 'board'
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Board</span>
                  </button>
                </div>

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

            <section aria-label="Tasks">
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
                      ? 'Your task workspace is empty'
                      : 'No tasks match your filters'}
                  </h2>
                  <p className="mt-1.5 text-sm text-zinc-600 max-w-md mx-auto">
                    {summary.total === 0
                      ? 'Create a new task above or reload the curated Data Structures, Java Programming, and engineering starter tasks.'
                      : 'Try adjusting your search query, topic, status, or priority filter.'}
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
                          <span>Create task</span>
                        </button>
                        <button
                          type="button"
                          disabled={seedingStarter}
                          onClick={handleLoadStarterTasks}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>
                            {seedingStarter ? 'Loading tasks...' : 'Load starter tasks'}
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
              ) : viewMode === 'board' ? (
                <TaskBoard
                  tasks={tasks}
                  onStatusChange={handleStatusChange}
                  onEdit={(selected) => {
                    setEditingTask(selected);
                    setFormOpen(true);
                  }}
                  onRequestDelete={(selected) => setDeletingTask(selected)}
                />
              ) : (
                <ul className="border border-zinc-200 rounded-lg divide-y divide-zinc-200 bg-white">
                  {tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      onToggleComplete={handleToggleComplete}
                      onStatusChange={handleStatusChange}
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
        defaultCategory={categoryFilter}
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
