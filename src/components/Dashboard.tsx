import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckSquare,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Trash2,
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
  highPriorityOpen: 0,
  categories: [],
  priorities: {
    high: 0,
    medium: 0,
    low: 0,
  },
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

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDTO | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskDTO | null>(null);
  const [clearAllOpen, setClearAllOpen] = useState(false);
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
        status:
          statusFilter === 'done'
            ? 'todo'
            : statusFilter === 'in_progress'
              ? 'in_progress'
              : 'todo',
        dueDate: null,
      });
      setQuickTitle('');
      showToast('Task added');
      await fetchTasks({ silent: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to add task.');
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
            : 'Task reopened'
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
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete task.');
    }
  }

  async function handleClearAll() {
    try {
      await tasksApi.clearAll();
      setClearAllOpen(false);
      showToast('All tasks cleared');
      await fetchTasks({ silent: true });
    } catch (err) {
      setClearAllOpen(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to clear tasks.'
      );
    }
  }

  async function handleLoadStarterTasks() {
    setSeedingStarter(true);
    setErrorMessage(null);
    try {
      await tasksApi.seedStarter();
      showToast('Loaded curated engineering tasks');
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

  const completionPct = useMemo(() => {
    if (summary.total === 0) return 0;
    return Math.round((summary.done / summary.total) * 100);
  }, [summary.done, summary.total]);

  const topNavItems: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: 'All Tasks' },
    { id: 'todo', label: 'To Do' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'done', label: 'Completed' },
  ];

  return (
    <div className="min-h-screen bg-white text-zinc-950">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-zinc-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-2.5 text-zinc-950 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
          >
            <span className="w-7 h-7 rounded-lg bg-zinc-950 text-white inline-flex items-center justify-center">
              <CheckSquare className="w-4 h-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">Clearlist</span>
          </button>

          <nav aria-label="Task status navigation" className="hidden md:flex items-center gap-6">
            {topNavItems.map((item) => {
              const active = statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`py-1.5 text-sm transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'border-blue-600 text-zinc-950 font-semibold'
                      : 'border-transparent text-zinc-500 hover:text-zinc-950 font-medium'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-6 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 text-balance">
            Engineering &amp; Study Workspace
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Organize milestones across Data Structures, Java Programming, System Architecture, Cloud, and Databases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Layout mode"
            className="inline-flex items-center p-1 bg-zinc-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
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
              aria-pressed={viewMode === 'board'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'board'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
          </div>

          {summary.total === 0 ? (
            <button
              type="button"
              disabled={seedingStarter}
              onClick={handleLoadStarterTasks}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100/70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{seedingStarter ? 'Loading...' : 'Load Starter Tasks'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setClearAllOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-600 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All Tasks</span>
            </button>
          )}
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7 grid grid-cols-1 lg:grid-cols-[276px_1fr] gap-6 items-start">
        <aside className="space-y-5">
          <section
            aria-label="Progress overview"
            className="bg-white border border-zinc-200 rounded-xl p-5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-950">Progress</h2>
              <span className="text-xl font-semibold text-blue-600 font-mono tabular-nums">
                {completionPct}%
              </span>
            </div>

            <div className="mt-3 h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            <p className="mt-2.5 text-xs text-zinc-600 font-mono tabular-nums">
              <span className="font-semibold text-zinc-950">{summary.done}</span> of{' '}
              <span className="font-semibold text-zinc-950">{summary.total}</span> tasks completed
            </p>

            <dl className="mt-4 pt-4 border-t border-zinc-200 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-zinc-600">To Do</dt>
                <dd className="font-mono tabular-nums font-semibold text-zinc-950">
                  {summary.todo}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-zinc-600">In Progress</dt>
                <dd className="font-mono tabular-nums font-semibold text-blue-700">
                  {summary.inProgress}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-zinc-600">Completed</dt>
                <dd className="font-mono tabular-nums font-semibold text-emerald-700">
                  {summary.done}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-zinc-600">High priority open</dt>
                <dd className="font-mono tabular-nums font-semibold text-red-600">
                  {summary.highPriorityOpen}
                </dd>
              </div>
            </dl>
          </section>

          <section
            aria-label="Topic and priority filters"
            className="bg-white border border-zinc-200 rounded-xl p-5 space-y-6"
          >
            <div>
              <h2 className="px-2.5 mb-2 text-xs font-medium text-zinc-500">
                Topics
              </h2>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    categoryFilter === 'all'
                      ? 'bg-blue-50 text-blue-700 font-medium'
                      : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950'
                  }`}
                >
                  <span>All Topics</span>
                  <span className="font-mono tabular-nums text-xs">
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
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        active
                          ? 'bg-blue-50 text-blue-700 font-medium'
                          : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="font-mono tabular-nums text-xs ml-2">
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-5 border-t border-zinc-200">
              <h2 className="px-2.5 mb-2 text-xs font-medium text-zinc-500">
                Priority
              </h2>
              <div className="space-y-1">
                {(
                  [
                    { id: 'all', label: 'All Priorities', count: summary.total },
                    { id: 'high', label: 'High', count: summary.priorities.high },
                    { id: 'medium', label: 'Medium', count: summary.priorities.medium },
                    { id: 'low', label: 'Low', count: summary.priorities.low },
                  ] as const
                ).map((item) => {
                  const active = priorityFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPriorityFilter(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        active
                          ? 'bg-blue-50 text-blue-700 font-medium'
                          : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="font-mono tabular-nums text-xs">
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </aside>

        <div className="min-w-0 space-y-5">
          <form
            onSubmit={handleQuickAdd}
            className="bg-white border border-zinc-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5"
          >
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Enter a new task..."
              aria-label="Quick add task title"
              maxLength={140}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-200 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
            />
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <select
                aria-label="Quick add priority"
                value={quickPriority}
                onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                className="px-3 py-2.5 text-sm text-zinc-800 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                aria-label="Quick add topic"
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="px-3 py-2.5 text-sm text-zinc-800 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={quickAdding || !quickTitle.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Plus className="w-4 h-4" />
                <span>{quickAdding ? 'Adding...' : 'Add Task'}</span>
              </button>
            </div>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl"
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

          <section
            aria-label="Task list workspace"
            className={
              viewMode === 'list'
                ? 'bg-white border border-zinc-200 rounded-xl overflow-hidden'
                : 'space-y-4'
            }
          >
            <div
              className={`flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                viewMode === 'list'
                  ? 'px-5 py-4 border-b border-zinc-200 bg-white'
                  : 'p-4 bg-white border border-zinc-200 rounded-xl'
              }`}
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks by title, topic, or notes..."
                  aria-label="Search tasks"
                  className="w-full pl-10 pr-4 py-2 text-sm text-zinc-950 bg-white border border-zinc-200 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <select
                  aria-label="Sort tasks"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as TaskSortField)}
                  className="px-3 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
                >
                  <option value="updated_desc">Recently updated</option>
                  <option value="priority_desc">Priority (high first)</option>
                  <option value="due_asc">Due date (earliest)</option>
                  <option value="due_desc">Due date (latest)</option>
                </select>

                <div
                  role="tablist"
                  aria-label="Status filter"
                  className="inline-flex items-center p-1 bg-zinc-100 rounded-lg"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'todo', label: 'To Do' },
                      { id: 'in_progress', label: 'In Progress' },
                      { id: 'done', label: 'Completed' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === tab.id}
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        statusFilter === tab.id
                          ? 'bg-white text-zinc-950 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 whitespace-nowrap"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="divide-y divide-zinc-200 bg-white">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse">
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-zinc-200 rounded w-1/2" />
                      <div className="h-3 bg-zinc-100 rounded w-1/4" />
                    </div>
                    <div className="h-8 w-44 bg-zinc-100 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : tasks.length === 0 ? (
              <div className="px-6 py-14 text-center bg-white rounded-xl">
                <h2 className="text-base font-semibold text-zinc-950">
                  {summary.total === 0
                    ? 'No tasks in your workspace'
                    : 'No tasks match your filters'}
                </h2>
                <p className="mt-1.5 text-sm text-zinc-600 max-w-md mx-auto">
                  {summary.total === 0
                    ? 'Add a task above or load our curated Data Structures, Java Programming, System Architecture, Cloud, and Database tasks.'
                    : 'Try clearing your search query or adjusting the topic, status, and priority filters.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {summary.total === 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(null);
                          setFormOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Create task</span>
                      </button>
                      <button
                        type="button"
                        disabled={seedingStarter}
                        onClick={handleLoadStarterTasks}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100/70 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>
                          {seedingStarter ? 'Loading...' : 'Load Starter Tasks'}
                        </span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="px-4 py-2 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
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
              <ul className="divide-y divide-zinc-200 bg-white">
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
        clearAllOpen={clearAllOpen}
        totalCount={summary.total}
        onCancel={() => {
          setDeletingTask(null);
          setClearAllOpen(false);
        }}
        onConfirmTask={handleDeleteTask}
        onConfirmClearAll={handleClearAll}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 text-sm font-medium text-zinc-950 bg-white border border-zinc-200 rounded-lg shadow-md"
        >
          <Check className="w-4 h-4 text-blue-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
