import React, { useMemo, useState } from 'react';
import { ArrowRight, BookMarked, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import type { Subject, SubjectColor, SubjectPayload } from '../types/index.ts';

const COLOR_OPTIONS: { value: SubjectColor; label: string; dotClass: string }[] = [
  { value: 'blue', label: 'Blue', dotClass: 'bg-blue-600' },
  { value: 'violet', label: 'Violet', dotClass: 'bg-violet-600' },
  { value: 'indigo', label: 'Indigo', dotClass: 'bg-indigo-600' },
  { value: 'emerald', label: 'Emerald', dotClass: 'bg-emerald-600' },
  { value: 'amber', label: 'Amber', dotClass: 'bg-amber-600' },
  { value: 'rose', label: 'Rose', dotClass: 'bg-rose-600' },
];

export function SubjectsView() {
  const {
    subjects,
    tasks,
    createSubject,
    updateSubject,
    deleteSubject,
    setSubjectFilterPreset,
    setActiveSection,
    pushToast,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [instructor, setInstructor] = useState('');
  const [color, setColor] = useState<SubjectColor>('blue');
  const [targetHoursPerWeek, setTargetHoursPerWeek] = useState('5');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const taskStatsBySubject = useMemo(() => {
    const map = new Map<string, { total: number; completed: number; minutes: number }>();
    for (const t of tasks) {
      const key = t.subjectId || t.subjectName;
      const cur = map.get(key) || { total: 0, completed: 0, minutes: 0 };
      cur.total += 1;
      if (t.status === 'Completed') cur.completed += 1;
      cur.minutes += t.estimatedMinutes || 0;
      map.set(key, cur);
    }
    return map;
  }, [tasks]);

  const openCreateModal = () => {
    setEditingSubject(null);
    setName('');
    setCode('');
    setInstructor('');
    setColor('blue');
    setTargetHoursPerWeek('5');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (subject: Subject) => {
    setEditingSubject(subject);
    setName(subject.name);
    setCode(subject.code);
    setInstructor(subject.instructor);
    setColor(subject.color);
    setTargetHoursPerWeek(String(subject.targetHoursPerWeek));
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!name.trim()) {
      setFormError('Please enter a subject name.');
      return;
    }
    const hrs = Number(targetHoursPerWeek);
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 40) {
      setFormError('Weekly target hours must be between 1 and 40.');
      return;
    }

    const payload: SubjectPayload = {
      name: name.trim(),
      code: code.trim() || 'COURSE',
      instructor: instructor.trim() || 'Faculty TBA',
      color,
      targetHoursPerWeek: Math.round(hrs),
    };

    setSubmitting(true);
    try {
      if (editingSubject) {
        await updateSubject(editingSubject.id, payload);
      } else {
        await createSubject(payload);
      }
      setModalOpen(false);
    } catch (err) {
      const msg = (err as Error).message;
      setFormError(msg);
      pushToast({ type: 'error', title: 'Could not save subject', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!subjectToDelete) return;
    setDeleting(true);
    try {
      await deleteSubject(subjectToDelete.id);
      setSubjectToDelete(null);
    } catch (err) {
      pushToast({ type: 'error', title: 'Delete failed', description: (err as Error).message });
    } finally {
      setDeleting(false);
    }
  };

  const handleViewCourseTasks = (subjectId: string) => {
    setSubjectFilterPreset(subjectId);
    setActiveSection('tasks');
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Enrolled Subjects
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organize your college courses, weekly study hour targets, and assignment progress.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Subject</span>
        </button>
      </section>

      {subjects.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <BookMarked className="h-11 w-11 text-slate-300 dark:text-slate-700" />
          <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
            No subjects added yet
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Add your semester courses to categorize assignments and track per-subject study targets.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add First Subject</span>
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {subjects.map((subject) => {
            const stat = taskStatsBySubject.get(subject.id) || {
              total: 0,
              completed: 0,
              minutes: 0,
            };
            const pct = stat.total === 0 ? 0 : Math.round((stat.completed / stat.total) * 100);
            const barClass =
              subject.color === 'violet'
                ? 'bg-violet-600'
                : subject.color === 'indigo'
                  ? 'bg-indigo-600'
                  : subject.color === 'emerald'
                    ? 'bg-emerald-600'
                    : subject.color === 'amber'
                      ? 'bg-amber-600'
                      : subject.color === 'rose'
                        ? 'bg-rose-600'
                        : 'bg-blue-600';

            return (
              <article
                key={subject.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                        {subject.code} · {subject.targetHoursPerWeek}h/week goal
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                        {subject.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {subject.instructor}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(subject)}
                        aria-label={`Edit ${subject.name}`}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubjectToDelete(subject)}
                        aria-label={`Delete ${subject.name}`}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span className="tabular-nums">
                        {stat.completed} of {stat.total} tasks completed
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    {Math.round((stat.minutes / 60) * 10) / 10}h total planned
                  </span>
                  <button
                    type="button"
                    onClick={() => handleViewCourseTasks(subject.id)}
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <span>View tasks</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Subject Form Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="subject-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2
                id="subject-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                {editingSubject ? 'Edit Subject' : 'Add Subject'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close subject modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="sub-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Subject Name
                </label>
                <input
                  id="sub-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Organic Chemistry"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sub-code"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Course Code
                  </label>
                  <input
                    id="sub-code"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="CHEM-210"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sub-hours"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Weekly Goal (hrs)
                  </label>
                  <input
                    id="sub-hours"
                    type="number"
                    min={1}
                    max={40}
                    value={targetHoursPerWeek}
                    onChange={(e) => setTargetHoursPerWeek(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sub-instructor"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Instructor
                </label>
                <input
                  id="sub-instructor"
                  type="text"
                  value={instructor}
                  onChange={(e) => setInstructor(e.target.value)}
                  placeholder="Prof. Name"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Accent Color
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setColor(opt.value)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        color === opt.value
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${opt.dotClass}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingSubject ? 'Save Changes' : 'Add Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(subjectToDelete)}
        title="Delete Subject"
        message={
          subjectToDelete
            ? `Are you sure you want to remove "${subjectToDelete.name}"? Existing tasks will remain in your planner.`
            : ''
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setSubjectToDelete(null)}
      />
    </div>
  );
}
