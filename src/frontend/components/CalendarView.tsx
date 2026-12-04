import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  formatDisplayDate,
  formatDuration,
  formatTime12h,
  getLocalTodayIso,
  isTaskOverdue,
} from '../utils/dates.ts';
import type { StudyTask } from '../types/index.ts';

interface CalendarViewProps {
  onNewTask: (defaultDate: string) => void;
  onViewTask: (task: StudyTask) => void;
  onEditTask: (task: StudyTask) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarView({ onNewTask, onViewTask, onEditTask }: CalendarViewProps) {
  const { tasks, toggleTaskStatus } = useApp();
  const todayIso = getLocalTodayIso();

  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [cursorMonth, setCursorMonth] = useState(() => {
    const [y, m] = todayIso.split('-').map(Number);
    return { year: y, month: m - 1 }; // 0-indexed month
  });

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(cursorMonth.year, cursorMonth.month, 1);
    const startWeekday = (firstOfMonth.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
    const gridStart = new Date(cursorMonth.year, cursorMonth.month, 1 - startWeekday);

    const cells: { iso: string; dayNum: number; inCurrentMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(gridStart);
      dt.setDate(gridStart.getDate() + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
      cells.push({
        iso,
        dayNum: dt.getDate(),
        inCurrentMonth: dt.getMonth() === cursorMonth.month,
      });
    }
    return cells;
  }, [cursorMonth]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, StudyTask[]>();
    for (const t of tasks) {
      const existing = map.get(t.dueDate) || [];
      existing.push(t);
      map.set(t.dueDate, existing);
    }
    for (const [k, list] of map.entries()) {
      list.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
      map.set(k, list);
    }
    return map;
  }, [tasks]);

  const selectedDayTasks = tasksByDate.get(selectedDate) || [];
  const monthLabel = new Date(cursorMonth.year, cursorMonth.month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    setCursorMonth((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const goToday = () => {
    const [y, m] = todayIso.split('-').map(Number);
    setCursorMonth({ year: y, month: m - 1 });
    setSelectedDate(todayIso);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Monthly Calendar Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{monthLabel}</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToday}
              className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1.5">
              {day}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell) => {
            const dayTasks = tasksByDate.get(cell.iso) || [];
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === todayIso;
            const hasOverdue = dayTasks.some((t) => isTaskOverdue(t, todayIso));

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(cell.iso)}
                className={`flex min-h-[74px] flex-col items-start justify-between rounded-xl border p-2 text-left transition-colors sm:min-h-[86px] ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                    : cell.inCurrentMonth
                      ? 'border-slate-100 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                      : 'border-transparent bg-slate-50/60 text-slate-400 dark:bg-slate-950/50 dark:text-slate-600'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-semibold tabular-nums ${
                      isToday
                        ? 'bg-blue-600 text-white'
                        : cell.inCurrentMonth
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {dayTasks.length > 0 && (
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        hasOverdue
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-violet-600 dark:text-violet-400'
                      }`}
                    >
                      {dayTasks.length}
                    </span>
                  )}
                </div>

                {dayTasks.length > 0 && (
                  <div className="mt-1 w-full space-y-0.5">
                    {dayTasks.slice(0, 2).map((t) => (
                      <p
                        key={t.id}
                        className={`truncate text-[11px] leading-tight ${
                          t.status === 'Completed'
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : isTaskOverdue(t, todayIso)
                              ? 'font-medium text-rose-600 dark:text-rose-400'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {t.title}
                      </p>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Schedule Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {selectedDate === todayIso ? 'Today' : 'Selected Date'}
            </p>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
              {formatDisplayDate(selectedDate)}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNewTask(selectedDate)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Task</span>
          </button>
        </div>

        {selectedDayTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <CalendarIcon className="h-9 w-9 text-slate-300 dark:text-slate-700" />
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              No tasks on this day
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Schedule a study session or deadline for {formatDisplayDate(selectedDate)}.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {selectedDayTasks.map((task) => {
              const done = task.status === 'Completed';
              const overdue = isTaskOverdue(task, todayIso);
              return (
                <li key={task.id} className="py-4 first:pt-4 last:pb-1">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTaskStatus(task)}
                      aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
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
                        className={`text-left text-sm font-semibold hover:text-blue-600 dark:hover:text-blue-400 ${
                          done
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </button>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">{formatTime12h(task.scheduledTime)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.subjectName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDuration(task.estimatedMinutes)}</span>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-xs">
                        {overdue ? (
                          <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Overdue
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">
                            {task.priority} priority
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
