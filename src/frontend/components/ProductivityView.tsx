import { useMemo } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { formatDuration, getCurrentWeekDates, getLocalTodayIso, isTaskOverdue } from '../utils/dates.ts';
import type { TaskPriority } from '../types/index.ts';

export function ProductivityView() {
  const { user, tasks, subjects } = useApp();
  const todayIso = getLocalTodayIso();

  const metrics = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed');
    const overdue = tasks.filter((t) => isTaskOverdue(t, todayIso));

    const totalMinutes = tasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
    const completedMinutes = completed.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
    const completionRate = total === 0 ? 0 : Math.round((completed.length / total) * 100);
    const onTimeRate =
      total === 0 ? 100 : Math.max(0, Math.round(((total - overdue.length) / total) * 100));

    return {
      total,
      completedCount: completed.length,
      overdueCount: overdue.length,
      totalMinutes,
      completedMinutes,
      completionRate,
      onTimeRate,
    };
  }, [tasks, todayIso]);

  const weeklyBreakdown = useMemo(() => {
    const days = getCurrentWeekDates(todayIso);
    const rows = days.map((day) => {
      const dayTasks = tasks.filter((t) => t.dueDate === day.iso);
      const completedMinutes = dayTasks
        .filter((t) => t.status === 'Completed')
        .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
      const plannedMinutes = dayTasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
      return {
        ...day,
        taskCount: dayTasks.length,
        completedCount: dayTasks.filter((t) => t.status === 'Completed').length,
        completedMinutes,
        plannedMinutes,
      };
    });
    const goalMinutes = (user?.dailyGoalHours || 4) * 60;
    const maxMinutes = Math.max(goalMinutes, ...rows.map((r) => r.plannedMinutes));
    return { rows, goalMinutes, maxMinutes };
  }, [tasks, todayIso, user?.dailyGoalHours]);

  const subjectBreakdown = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; total: number; completed: number; minutes: number; completedMinutes: number }
    >();

    for (const sub of subjects) {
      groups.set(sub.id, {
        name: sub.name,
        total: 0,
        completed: 0,
        minutes: 0,
        completedMinutes: 0,
      });
    }

    for (const task of tasks) {
      const key = task.subjectId && groups.has(task.subjectId) ? task.subjectId : task.subjectName;
      const cur = groups.get(key) || {
        name: task.subjectName,
        total: 0,
        completed: 0,
        minutes: 0,
        completedMinutes: 0,
      };
      cur.total += 1;
      cur.minutes += task.estimatedMinutes || 0;
      if (task.status === 'Completed') {
        cur.completed += 1;
        cur.completedMinutes += task.estimatedMinutes || 0;
      }
      groups.set(key, cur);
    }

    return Array.from(groups.values()).sort((a, b) => b.minutes - a.minutes);
  }, [subjects, tasks]);

  const priorityStats = useMemo(() => {
    return (['High', 'Medium', 'Low'] as TaskPriority[]).map((priority) => {
      const subset = tasks.filter((t) => t.priority === priority);
      const done = subset.filter((t) => t.status === 'Completed').length;
      const pct = subset.length === 0 ? 0 : Math.round((done / subset.length) * 100);
      return { priority, total: subset.length, done, pct };
    });
  }, [tasks]);

  return (
    <div className="space-y-6">
      {/* Top Productivity KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion Rate</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
            {metrics.completionRate}%
          </p>
          <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {metrics.completedCount} of {metrics.total} tasks completed
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Study Time</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-violet-600 dark:text-violet-400">
            {formatDuration(metrics.completedMinutes)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            Out of {formatDuration(metrics.totalMinutes)} planned
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">On-Schedule Ratio</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {metrics.onTimeRate}%
          </p>
          <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {metrics.overdueCount} currently overdue
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Goal Target</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {user?.dailyGoalHours || 4}h
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configurable in Settings
          </p>
        </div>
      </section>

      {/* Weekly Study Minutes vs Daily Goal */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Weekly Study Effort
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Completed vs. planned study minutes across the current week
            </p>
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
            Daily target: {user?.dailyGoalHours || 4}h ({weeklyBreakdown.goalMinutes}m)
          </span>
        </div>

        <div className="mt-6 space-y-3.5">
          {weeklyBreakdown.rows.map((row) => {
            const plannedPct = Math.round((row.plannedMinutes / weeklyBreakdown.maxMinutes) * 100);
            const completedPct = Math.round((row.completedMinutes / weeklyBreakdown.maxMinutes) * 100);
            const isToday = row.iso === todayIso;

            return (
              <div key={row.iso} className="grid grid-cols-12 items-center gap-3">
                <div className="col-span-3 text-xs sm:col-span-2">
                  <span
                    className={`font-semibold ${
                      isToday
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {row.shortDay}
                  </span>{' '}
                  <span className="text-slate-400 dark:text-slate-500">{row.label}</span>
                </div>

                <div className="col-span-6 sm:col-span-8">
                  <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      style={{ width: `${plannedPct}%` }}
                      className="absolute inset-y-0 left-0 rounded-full bg-violet-200 dark:bg-violet-900/70"
                    />
                    <div
                      style={{ width: `${completedPct}%` }}
                      className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-600 to-violet-600"
                    />
                  </div>
                </div>

                <div className="col-span-3 text-right text-xs font-medium tabular-nums text-slate-600 sm:col-span-2 dark:text-slate-300">
                  {formatDuration(row.completedMinutes)} / {formatDuration(row.plannedMinutes)}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subject & Priority Breakdown */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Progress by Subject
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Task completion and study hours across courses
          </p>

          {subjectBreakdown.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
              Add subjects and tasks to view course-level analytics.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {subjectBreakdown.map((item) => {
                const pct = item.total === 0 ? 0 : Math.round((item.completed / item.total) * 100);
                return (
                  <div key={item.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.name}
                      </span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {item.completed}/{item.total} tasks · {formatDuration(item.completedMinutes)} done
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Completion by Priority
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            How effectively you are clearing high-impact assignments
          </p>

          <div className="mt-5 space-y-4">
            {priorityStats.map((row) => (
              <div
                key={row.priority}
                className="flex items-center justify-between border-b border-slate-100 pb-3.5 last:border-b-0 last:pb-0 dark:border-slate-800"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {row.priority} Priority
                  </p>
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {row.done} of {row.total} completed
                  </p>
                </div>
                <span className="font-display text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {row.pct}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
