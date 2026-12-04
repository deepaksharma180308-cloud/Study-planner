export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Pending' | 'Completed';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  dailyGoalHours: number;
  major: string;
  semester: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  dailyGoalHours: number;
  major: string;
  semester: string;
  createdAt: string;
}

export interface SubjectRecord {
  id: string;
  userId: string;
  name: string;
  code: string;
  instructor: string;
  color: 'blue' | 'violet' | 'indigo' | 'emerald' | 'amber' | 'rose';
  targetHoursPerWeek: number;
  createdAt: string;
}

export interface TaskRecord {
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
