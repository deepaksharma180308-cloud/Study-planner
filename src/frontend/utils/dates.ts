import type { StudyTask } from '../types/index.ts';

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isTaskOverdue(task: Pick<StudyTask, 'dueDate' | 'status'>, todayIso = getLocalTodayIso()): boolean {
  return task.status === 'Pending' && task.dueDate < todayIso;
}

export function formatDisplayDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

export function getRelativeDayLabel(isoDate: string, todayIso = getLocalTodayIso()): string {
  if (isoDate === todayIso) return 'Today';
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const todayDt = new Date(ty, tm - 1, td);
  const tomorrowDt = new Date(todayDt);
  tomorrowDt.setDate(tomorrowDt.getDate() + 1);
  const yesterdayDt = new Date(todayDt);
  yesterdayDt.setDate(yesterdayDt.getDate() - 1);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  if (isoDate === fmt(tomorrowDt)) return 'Tomorrow';
  if (isoDate === fmt(yesterdayDt)) return 'Yesterday';
  return formatShortDate(isoDate);
}

export function getCurrentWeekDates(todayIso = getLocalTodayIso()): { iso: string; label: string; shortDay: string }[] {
  const [y, m, d] = todayIso.split('-').map(Number);
  const anchor = new Date(y, m - 1, d);
  const dayOfWeek = anchor.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);

  const days: { iso: string; label: string; shortDay: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(
      cur.getDate()
    ).padStart(2, '0')}`;
    days.push({
      iso,
      label: cur.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      shortDay: cur.toLocaleDateString('en-US', { weekday: 'short' }),
    });
  }
  return days;
}
