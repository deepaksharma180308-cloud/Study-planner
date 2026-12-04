import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  formatDisplayDate,
  formatDuration,
  formatTime12h,
  getLocalTodayIso,
  isTaskOverdue,
} from '../utils/dates.ts';
import type { StudyTask, TaskPriority } from '../types/index.ts';

interface TasksViewProps {
  onNewTask: () => void;
  onViewTask: (task: StudyTask) => void;
  onEditTask: (task: StudyTask) => void;
  onDeleteTask: (task: StudyTask) => void;
}

type StatusFilter = 'all' | 'Pending' | 'Completed' | 'Overdue';
type PriorityFilter = 'all' | TaskPriority;
type SortOption = 'due-asc' | 'due-desc' | 'priority';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export function TasksView({
  onNewTask,
  onViewTask,
  onEditTask,
  onDeleteTask,
}: TasksViewProps) {
  const { tasks, subjects, subjectFilterPreset, setSubjectFilterPreset, toggleTaskStatus } =
    useApp();
  const todayIso = getLocalTodayIso();

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState(subjectFilterPreset || 'all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('due-asc');

  useEffect(() => {
    if (subjectFilterPreset && subjectFilterPreset !== subjectFilter) {
      setSubjectFilter(subjectFilterPreset);
    }
  }, [subjectFilterPreset]);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = tasks.filter((task) => {
      if (query) {
        const matchesTitle = task.title.toLowerCase().includes(query);
        const matchesDesc = task.description.toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc) return false;
      }

      if (subjectFilter !== 'all') {
        if (task.subjectId !== subjectFilter && task.subjectName !== subjectFilter) {
          return false;
        }
      }

      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }

      if (statusFilter === 'Overdue') {
        if (!isTaskOverdue(task, todayIso)) return false;
      } else if (statusFilter !== 'all' && task.status !== statusFilter) {
        return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'due-asc') {
        return a.dueDate.localeCompare(b.dueDate) || a.scheduledTime.localeCompare(b.scheduledTime);
      }
      if (sortBy === 'due-desc') {
        return b.dueDate.localeCompare(a.dueDate) || b.scheduledTime.localeCompare(a.scheduledTime);
      }
      return (
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        a.dueDate.localeCompare(b.dueDate)
      );
    });
  }, [tasks, searchQuery, subjectFilter, priorityFilter, statusFilter, sortBy, todayIso]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    subjectFilter !== 'all' ||
    priorityFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setSubjectFilter('all');
    setSubjectFilterPreset('all');
    setPriorityFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Filters & Sort */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search study tasks by title..."
              aria-label="Search study tasks by title"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setSubjectFilterPreset(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none dark:text-slate-200"
              >
                <option value="due-asc">Due Date: Soonest</option>
                <option value="due-desc">Due Date: Latest</option>
                <option value="priority">Priority: Highest</option>
              </select>
            </div>
          </div>
        </div>

        {/* Status Segmented Tabs + Count */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['all', 'Pending', 'Completed', 'Overdue'] as StatusFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab === 'all' ? 'All Tasks' : tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              Showing {filteredTasks.length} of {tasks.length} tasks
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Task List / Empty State */}
      {filteredTasks.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2 className="h-11 w-11 text-slate-300 dark:text-slate-700" />
          <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
            {tasks.length === 0 ? 'No study tasks yet' : 'No matching study tasks'}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {tasks.length === 0
              ? 'Create your first assignment, reading, or exam prep task to start organizing your week.'
              : 'Try adjusting your search term, subject filter, or status selection.'}
          </p>
          <div className="mt-5 flex items-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Reset Filters
              </button>
            ) : null}
            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Add Study Task</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTasks.map((task) => {
              const done = task.status === 'Completed';
              const overdue = isTaskOverdue(task, todayIso);

              return (
                <li
                  key={task.id}
                  className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center dark:hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => toggleTaskStatus(task)}
                      aria-label={
                        done ? `Mark "${task.title}" as pending` : `Mark "${task.title}" as completed`
                      }
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        done
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : overdue
                            ? 'border-rose-400 bg-white hover:border-emerald-600 dark:border-rose-500 dark:bg-slate-950'
                            : 'border-slate-300 bg-white hover:border-blue-600 dark:border-slate-600 dark:bg-slate-950'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onViewTask(task)}
                        className={`block truncate text-left text-base font-semibold transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                          done
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </button>

                      {task.description && (
                        <p className="mt-0.5 line-clamp-1 text-sm text-slate-500 dark:text-slate-400">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-blue-600 dark:text-blue-400">
                          {task.subjectName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatDisplayDate(task.dueDate)} at {formatTime12h(task.scheduledTime)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDuration(task.estimatedMinutes)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'High'
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : task.priority === 'Medium'
                                ? 'font-semibold text-amber-600 dark:text-amber-400'
                                : 'font-medium text-slate-600 dark:text-slate-300'
                          }
                        >
                          {task.priority} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        {overdue ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Overdue
                          </span>
                        ) : (
                          <span
                            className={
                              done
                                ? 'font-medium text-emerald-600 dark:text-emerald-400'
                                : 'font-medium text-slate-600 dark:text-slate-300'
                            }
                          >
                            {task.status}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 pl-8 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => onViewTask(task)}
                      aria-label={`View details for ${task.title}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Edit ${task.title}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task)}
                      aria-label={`Delete ${task.title}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
