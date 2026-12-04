import { AlertCircle, Calendar, CheckCircle2, Clock, Edit3, Trash2, X } from 'lucide-react';
import {
  formatDisplayDate,
  formatDuration,
  formatTime12h,
  isTaskOverdue,
} from '../utils/dates.ts';
import type { StudyTask } from '../types/index.ts';

interface TaskDetailModalProps {
  task: StudyTask | null;
  onClose: () => void;
  onEdit: (task: StudyTask) => void;
  onDelete: (task: StudyTask) => void;
  onToggleStatus: (task: StudyTask) => void;
}

export function TaskDetailModal({
  task,
  onClose,
  onEdit,
  onDelete,
  onToggleStatus,
}: TaskDetailModalProps) {
  if (!task) return null;

  const overdue = isTaskOverdue(task);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-blue-600 dark:text-blue-400">{task.subjectName}</span>
              <span aria-hidden="true">·</span>
              <span>{task.priority} priority</span>
              <span aria-hidden="true">·</span>
              {overdue ? (
                <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Overdue
                </span>
              ) : (
                <span
                  className={
                    task.status === 'Completed'
                      ? 'font-medium text-emerald-600 dark:text-emerald-400'
                      : 'font-medium text-amber-600 dark:text-amber-400'
                  }
                >
                  {task.status}
                </span>
              )}
            </div>
            <h2
              id="task-detail-title"
              className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {task.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 border-y border-slate-100 py-4 text-sm sm:grid-cols-2 dark:border-slate-800">
          <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="tabular-nums">{formatDisplayDate(task.dueDate)}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
            <Clock className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="tabular-nums">
              {formatTime12h(task.scheduledTime)} · {formatDuration(task.estimatedMinutes)}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Notes</h3>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {task.description || 'No additional notes provided for this task.'}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onToggleStatus(task)}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              task.status === 'Completed'
                ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {task.status === 'Completed' ? 'Mark as Pending' : 'Mark as Completed'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(task);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Edit3 className="h-4 w-4" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(task);
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
