import React, { useEffect, useState } from 'react';
import { Download, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function SettingsView() {
  const { user, tasks, subjects, storageMode, theme, toggleTheme, updateProfile, pushToast } =
    useApp();

  const [name, setName] = useState(user?.name || '');
  const [major, setMajor] = useState(user?.major || '');
  const [semester, setSemester] = useState(user?.semester || '');
  const [dailyGoalHours, setDailyGoalHours] = useState(String(user?.dailyGoalHours || 4));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setMajor(user.major);
    setSemester(user.semester);
    setDailyGoalHours(String(user.dailyGoalHours));
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    const hrs = Number(dailyGoalHours);
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 16) {
      setError('Daily study goal must be between 1 and 16 hours.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        major: major.trim(),
        semester: semester.trim(),
        dailyGoalHours: Math.round(hrs * 10) / 10,
      });
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      pushToast({ type: 'error', title: 'Update failed', description: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      student: { name: user?.name, email: user?.email, major: user?.major, semester: user?.semester },
      subjects,
      tasks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studymate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      type: 'success',
      title: 'Study data exported',
      description: 'Downloaded your subjects and tasks backup.',
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Student Profile Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Student Profile & Study Goals
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Personalize your dashboard greeting, academic term, and daily target hours.
        </p>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Full Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                required
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Account Email
              </label>
              <input
                id="settings-email"
                type="email"
                value={user?.email || ''}
                disabled
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="settings-major"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Major / Program
              </label>
              <input
                id="settings-major"
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder="Computer Science"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="settings-semester"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Semester
              </label>
              <input
                id="settings-semester"
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="Fall 2026"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="settings-goal"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Daily Goal (hours)
              </label>
              <input
                id="settings-goal"
                type="number"
                min={1}
                max={16}
                step={0.5}
                value={dailyGoalHours}
                onChange={(e) => setDailyGoalHours(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="whitespace-nowrap rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Appearance & Data Portability */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Appearance & Storage
        </h2>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          <div className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Color Theme
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between bright daytime mode and low-glare dark mode.
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:self-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span>{theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}</span>
            </button>
          </div>

          <div className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Data Persistence
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {storageMode === 'mongodb'
                  ? 'Connected to MongoDB with local browser cache sync.'
                  : 'Persisted on the Express server and synced to browser localStorage.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:self-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-4 w-4" />
              <span>Export JSON Backup</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
