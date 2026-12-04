import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authApi,
  loadWorkspaceCache,
  saveWorkspaceCache,
  subjectApi,
  taskApi,
} from '../services/api.ts';
import { getLocalTodayIso } from '../utils/dates.ts';
import type {
  NavSection,
  StudyTask,
  Subject,
  SubjectPayload,
  TaskPayload,
  ToastMessage,
  User,
} from '../types/index.ts';

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  storageMode: string;
  tasks: StudyTask[];
  subjects: Subject[];
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  subjectFilterPreset: string;
  setSubjectFilterPreset: (subjectId: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'dailyGoalHours' | 'major' | 'semester'>>) => Promise<void>;
  createTask: (payload: TaskPayload) => Promise<StudyTask>;
  updateTask: (id: string, payload: Partial<TaskPayload>) => Promise<StudyTask>;
  toggleTaskStatus: (task: StudyTask) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  createSubject: (payload: SubjectPayload) => Promise<Subject>;
  updateSubject: (id: string, payload: Partial<SubjectPayload>) => Promise<Subject>;
  deleteSubject: (id: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_STORAGE_KEY = 'studymate_theme';

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore localStorage access errors
  }
  return 'light';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [storageMode, setStorageMode] = useState('local');
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [subjectFilterPreset, setSubjectFilterPreset] = useState<string>('all');
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4000);
    },
    [dismissToast]
  );

  const loadUserWorkspace = useCallback(async (currentUser: User) => {
    const cached = loadWorkspaceCache(currentUser.id);
    if (cached) {
      setTasks(cached.tasks);
      setSubjects(cached.subjects);
    }
    setDataLoading(true);
    try {
      const [fetchedTasks, fetchedSubjects] = await Promise.all([taskApi.list(), subjectApi.list()]);
      setTasks(fetchedTasks);
      setSubjects(fetchedSubjects);
      saveWorkspaceCache(currentUser.id, fetchedTasks, fetchedSubjects);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Sync error',
        description: (err as Error).message,
      });
    } finally {
      setDataLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const res = await authApi.me();
        if (!active) return;
        setUser(res.user);
        setStorageMode(res.storageMode);
        await loadUserWorkspace(res.user);
      } catch {
        // Not signed in yet
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [loadUserWorkspace]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login({ email, password });
      setUser(res.user);
      setStorageMode(res.storageMode);
      setActiveSection('dashboard');
      await loadUserWorkspace(res.user);
      pushToast({
        type: 'success',
        title: `Welcome back, ${res.user.name.split(' ')[0]}`,
        description: 'Your study schedule is synced and ready.',
      });
    },
    [loadUserWorkspace, pushToast]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await authApi.register({
        name,
        email,
        password,
        localToday: getLocalTodayIso(),
      });
      setUser(res.user);
      setStorageMode(res.storageMode);
      setActiveSection('dashboard');
      await loadUserWorkspace(res.user);
      pushToast({
        type: 'success',
        title: 'Account created',
        description: `Starter courses and study tasks are ready, ${res.user.name.split(' ')[0]}.`,
      });
    },
    [loadUserWorkspace, pushToast]
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setTasks([]);
    setSubjects([]);
    setActiveSection('dashboard');
    setSubjectFilterPreset('all');
    pushToast({
      type: 'info',
      title: 'Signed out',
      description: 'Your study data remains safely saved.',
    });
  }, [pushToast]);

  const updateProfile = useCallback(
    async (patch: Partial<Pick<User, 'name' | 'dailyGoalHours' | 'major' | 'semester'>>) => {
      const res = await authApi.updateProfile(patch);
      setUser(res.user);
      pushToast({
        type: 'success',
        title: 'Profile updated',
        description: 'Your study preferences have been saved.',
      });
    },
    [pushToast]
  );

  const createTask = useCallback(
    async (payload: TaskPayload) => {
      const created = await taskApi.create(payload);
      setTasks((prev) => {
        const next = [...prev, created].sort(
          (a, b) => a.dueDate.localeCompare(b.dueDate) || a.scheduledTime.localeCompare(b.scheduledTime)
        );
        if (user) saveWorkspaceCache(user.id, next, subjects);
        return next;
      });
      pushToast({
        type: 'success',
        title: 'Task added',
        description: `"${created.title}" has been added to your planner.`,
      });
      return created;
    },
    [pushToast, subjects, user]
  );

  const updateTask = useCallback(
    async (id: string, payload: Partial<TaskPayload>) => {
      const updated = await taskApi.update(id, payload);
      setTasks((prev) => {
        const next = prev
          .map((t) => (t.id === id ? updated : t))
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.scheduledTime.localeCompare(b.scheduledTime));
        if (user) saveWorkspaceCache(user.id, next, subjects);
        return next;
      });
      pushToast({
        type: 'success',
        title: 'Task updated',
        description: `"${updated.title}" has been saved.`,
      });
      return updated;
    },
    [pushToast, subjects, user]
  );

  const toggleTaskStatus = useCallback(
    async (task: StudyTask) => {
      const nextStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
      const updated = await taskApi.update(task.id, { status: nextStatus });
      setTasks((prev) => {
        const next = prev.map((t) => (t.id === task.id ? updated : t));
        if (user) saveWorkspaceCache(user.id, next, subjects);
        return next;
      });
      pushToast({
        type: 'success',
        title: nextStatus === 'Completed' ? 'Task completed' : 'Task reopened',
        description: updated.title,
      });
    },
    [pushToast, subjects, user]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      await taskApi.remove(id);
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (user) saveWorkspaceCache(user.id, next, subjects);
        return next;
      });
      pushToast({
        type: 'success',
        title: 'Task deleted',
        description: 'The study task has been removed.',
      });
    },
    [pushToast, subjects, user]
  );

  const createSubject = useCallback(
    async (payload: SubjectPayload) => {
      const created = await subjectApi.create(payload);
      setSubjects((prev) => {
        const next = [...prev, created].sort((a, b) => a.name.localeCompare(b.name));
        if (user) saveWorkspaceCache(user.id, tasks, next);
        return next;
      });
      pushToast({
        type: 'success',
        title: 'Subject added',
        description: `${created.code} · ${created.name}`,
      });
      return created;
    },
    [pushToast, tasks, user]
  );

  const updateSubject = useCallback(
    async (id: string, payload: Partial<SubjectPayload>) => {
      const updated = await subjectApi.update(id, payload);
      setSubjects((prev) => {
        const next = prev
          .map((s) => (s.id === id ? updated : s))
          .sort((a, b) => a.name.localeCompare(b.name));
        const nextTasks = tasks.map((t) =>
          t.subjectId === id ? { ...t, subjectName: updated.name } : t
        );
        setTasks(nextTasks);
        if (user) saveWorkspaceCache(user.id, nextTasks, next);
        return next;
      });
      pushToast({
        type: 'success',
        title: 'Subject updated',
        description: `${updated.code} · ${updated.name}`,
      });
      return updated;
    },
    [pushToast, tasks, user]
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      await subjectApi.remove(id);
      setSubjects((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (user) saveWorkspaceCache(user.id, tasks, next);
        return next;
      });
      pushToast({
        type: 'success',
        title: 'Subject removed',
        description: 'Existing tasks linked to this subject were kept.',
      });
    },
    [pushToast, tasks, user]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        dataLoading,
        storageMode,
        tasks,
        subjects,
        activeSection,
        setActiveSection,
        subjectFilterPreset,
        setSubjectFilterPreset,
        theme,
        toggleTheme,
        toasts,
        pushToast,
        dismissToast,
        login,
        register,
        logout,
        updateProfile,
        createTask,
        updateTask,
        toggleTaskStatus,
        deleteTask,
        createSubject,
        updateSubject,
        deleteSubject,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
