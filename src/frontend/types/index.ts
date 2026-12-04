export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Pending' | 'Completed';

export type NavSection =
  | 'dashboard'
  | 'tasks'
  | 'calendar'
  | 'subjects'
  | 'productivity'
  | 'settings';

export type SubjectColor = 'blue' | 'violet' | 'indigo' | 'emerald' | 'amber' | 'rose';

export interface User {
  id: string;
  name: string;
  email: string;
  dailyGoalHours: number;
  major: string;
  semester: string;
  createdAt: string;
}

export interface Subject {
  id: string;
  userId: string;
  name: string;
  code: string;
  instructor: string;
  color: SubjectColor;
  targetHoursPerWeek: number;
  createdAt: string;
}

export interface StudyTask {
  id: string;
  userId: string;
  title: string;
  description: string;
  subjectId: string;
  subjectName: string;
  dueDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  estimatedMinutes: number;
  priority: TaskPriority;
  status: TaskStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskPayload {
  title: string;
  description: string;
  subjectId: string;
  subjectName: string;
  dueDate: string;
  scheduledTime: string;
  estimatedMinutes: number;
  priority: TaskPriority;
  status: TaskStatus;
}

export interface SubjectPayload {
  name: string;
  code: string;
  instructor: string;
  color: SubjectColor;
  targetHoursPerWeek: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
