import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  formatDuration,
  formatShortDate,
  formatTime12h,
  getCurrentWeekDates,
  getLocalTodayIso,
  isTaskOverdue,
} from '../utils/dates.ts';
import type { StudyTask } from '../types/index.ts';

interface DashboardViewProps {
  onNewTask: (defaultDate?: string) => void;
  onViewTask: (task: StudyTask) => void;
  onEditTask: (task: StudyTask) => void;
}

export function DashboardView({ onNewTask, onViewTask, onEditTask }: DashboardViewProps) {
  const { user, tasks, dataLoading, toggleTaskStatus, setActiveSection } = useApp();
  const todayIso = getLocalTodayIso();
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const firstName = (user?.name || 'Student').split(' ')[0];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const pending = tasks.filter((t) => t.status === 'Pending').length;
    const overdue = tasks.filter((t) => isTaskOverdue(t, todayIso)).length;
    const completionPct = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pending, overdue, completionPct };
  }, [tasks, todayIso]);

  const todaysSchedule = useMemo(() => {
    return tasks
      .filter((t) => t.dueDate === todayIso)
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  }, [tasks, todayIso]);

  const overdueTasks = useMemo(() => {
    return tasks
      .filter((t) => isTaskOverdue(t, todayIso))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, todayIso]);

  const weekSummary = useMemo(() => {
    const days = getCurrentWeekDates(todayIso);
    const items = days.map((d) => {
      const dayTasks = tasks.filter((t) => t.dueDate === d.iso);
      const completed = dayTasks.filter((t) => t.status === 'Completed').length;
      const pending = dayTasks.filter((t) => t.status === 'Pending').length;
      const totalMinutes = dayTasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
      return {
        ...d,
        total: dayTasks.length,
        completed,
        pending,
        totalMinutes,
      };
    });
    const maxCount = Math.max(3, ...items.map((i) => i.total));
    return { items, maxCount };
  }, [tasks, todayIso]);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  if (dataLoading && tasks.length === 0) {
    return (
      <div className="space-y-6">
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      </div>
    );
  }

  const circleRadius = 46;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset =
    circleCircumference - (stats.completionPct / 100) * circleCircumference;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            {todayFormatted} · {user?.semester || 'Current Term'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {todaysSchedule.length > 0
              ? `You have ${todaysSchedule.length} study ${
                  todaysSchedule.length === 1 ? 'session' : 'sessions'
                } scheduled for today.Keep up the great work!`
              : 'No study sessions scheduled for today yet. Start small, stay consistent, and achieve your goals.'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveSection('tasks')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span>All Tasks</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* 4-Column KPI Row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Study Tasks</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across all active courses
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Tasks</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
            {stats.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Remaining to complete
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Tasks</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.completed}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.completionPct}% overall completion
            {stats.completionPct === 100
            ? ' · Excellent work!'
            : stats.completionPct >= 50
              ? ' · Great progress!'
              : ' · Keep pushing forward!'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue Tasks</p>
          <p
            className={`mt-2 font-display text-3xl font-bold tabular-nums ${
              stats.overdue > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {stats.overdue}
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.overdue > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                Needs immediate review
              </span>
            ) : (
              'All deadlines on track'
            )}
          </p>
        </div>
      </section>

      {/* Main Focal Split: Today's Schedule + Weekly Productivity */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Today's Study Schedule */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Today&apos;s Study Schedule
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Chronological plan for {formatShortDate(todayIso)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNewTask(todayIso)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Today</span>
            </button>
          </div>

          {todaysSchedule.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <CalendarClock className="h-10 w-10 text-slate-300 dark:text-slate-700" />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No tasks scheduled for today
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Plan a study block or assignment deadline for today to stay organized.
              </p>
              <button
                type="button"
                onClick={() => onNewTask(todayIso)}
                className="mt-4 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Schedule Study Task</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todaysSchedule.map((task) => {
                const done = task.status === 'Completed';
                return (
                  <li key={task.id} className="flex items-start gap-3.5 py-4 first:pt-4 last:pb-1">
                    <button
                      type="button"
                      onClick={() => toggleTaskStatus(task)}
                      aria-label={done ? `Mark "${task.title}" as pending` : `Mark "${task.title}" as completed`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        done
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white hover:border-blue-600 dark:border-slate-600 dark:bg-slate-950'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onViewTask(task)}
                        className={`text-left text-sm font-semibold transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                          done
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatTime12h(task.scheduledTime)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.subjectName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDuration(task.estimatedMinutes)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'High'
                              ? 'font-medium text-rose-600 dark:text-rose-400'
                              : task.priority === 'Medium'
                                ? 'font-medium text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {task.priority} priority
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      Edit
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Completion Percentage + Weekly Productivity Overview */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Weekly Productivity Overview
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Overall task completion and this week&apos;s daily breakdown
            </p>

            {/* Overall Task Completion Progress */}
            <div className="mt-5 flex items-center gap-5 border-b border-slate-100 pb-5 dark:border-slate-800">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                  <circle
                    cx="56"
                    cy="56"
                    r={circleRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={circleRadius}
                    fill="none"
                    stroke="url(#studymate-ring-grad)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circleCircumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-300"
                  />
                  <defs>
                    <linearGradient id="studymate-ring-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#2563EB" />
                      <stop offset="100%" stopColor="#7C3AED" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {stats.completionPct}%
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Overall Completion
                </p>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {stats.completed}
                  </span>{' '}
                  of{' '}
                  <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {stats.total}
                  </span>{' '}
                  total study tasks completed.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSection('productivity')}
                  className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  <span>View full analytics</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 7-Day Bar Chart */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>This week (Mon – Sun)</span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                  Completed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-violet-200 dark:bg-violet-900" />
                  Pending
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {weekSummary.items.map((day) => {
                const isToday = day.iso === todayIso;
                const totalHeightPct =
                  day.total === 0 ? 6 : Math.max(14, Math.round((day.total / weekSummary.maxCount) * 100));
                const completedShare =
                  day.total === 0 ? 0 : Math.round((day.completed / day.total) * 100);

                return (
                  <div
                    key={day.iso}
                    onMouseEnter={() => setHoveredDay(day.iso)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="relative flex flex-col items-center"
                  >
                    {hoveredDay === day.iso && (
                      <div className="absolute -top-11 z-10 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-900 px-2 py-1 text-[11px] font-medium text-white shadow-md dark:border-slate-700 dark:bg-slate-800">
                        {day.label}: {day.completed}/{day.total} done
                      </div>
                    )}
                    <div className="flex h-32 w-full items-end justify-center">
                      <div
                        style={{ height: `${totalHeightPct}%` }}
                        className="flex w-full max-w-[28px] flex-col justify-end overflow-hidden rounded-t-lg bg-violet-200 transition-all duration-200 dark:bg-violet-900/70"
                      >
                        <div
                          style={{ height: `${completedShare}%` }}
                          className="w-full bg-gradient-to-t from-blue-600 to-violet-600 transition-all duration-200"
                        />
                      </div>
                    </div>
                    <span
                      className={`mt-2 text-xs font-medium ${
                        isToday
                          ? 'font-bold text-blue-600 dark:text-blue-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {day.shortDay}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Overdue Tasks Attention Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Overdue Tasks
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pending assignments past their scheduled due date
            </p>
          </div>
          {overdueTasks.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveSection('tasks')}
              className="whitespace-nowrap text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Manage in My Tasks
            </button>
          )}
        </div>

        {overdueTasks.length === 0 ? (
          <div className="flex items-center gap-3 py-6 text-sm text-slate-600 dark:text-slate-400">
            <Clock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span>You have zero overdue tasks. Keep up the steady momentum!</span>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {overdueTasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleTaskStatus(task)}
                    aria-label={`Mark "${task.title}" as completed`}
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-rose-400 bg-white transition-colors hover:bg-emerald-50 dark:border-rose-500 dark:bg-slate-950"
                  />
                  <div>
                    <button
                      type="button"
                      onClick={() => onViewTask(task)}
                      className="text-left text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      {task.title}
                    </button>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Overdue
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Due {formatShortDate(task.dueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.subjectName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.priority} priority</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Reschedule
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
