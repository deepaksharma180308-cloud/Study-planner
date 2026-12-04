import type { StudyTask, Subject, SubjectPayload, TaskPayload, User } from '../types/index.ts';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

const CACHE_PREFIX = 'studymate_workspace_';

export function saveWorkspaceCache(userId: string, tasks: StudyTask[], subjects: Subject[]): void {
  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${userId}`,
      JSON.stringify({ tasks, subjects, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadWorkspaceCache(userId: string): { tasks: StudyTask[]; subjects: Subject[] } | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { tasks?: StudyTask[]; subjects?: Subject[] };
    if (Array.isArray(parsed.tasks) && Array.isArray(parsed.subjects)) {
      return { tasks: parsed.tasks, subjects: parsed.subjects };
    }
    return null;
  } catch {
    return null;
  }
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  headers.set('X-Requested-With', 'StudyMate');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export const authApi = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    localToday: string;
  }): Promise<{ user: User; token: string; storageMode: string }> {
    const res = await apiRequest<{ user: User; token: string; storageMode: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ user: User; token: string; storageMode: string }> {
    const res = await apiRequest<{ user: User; token: string; storageMode: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  async me(): Promise<{ user: User; token: string; storageMode: string }> {
    const res = await apiRequest<{ user: User; token: string; storageMode: string }>('/api/auth/me', {
      method: 'GET',
    });
    setAuthToken(res.token);
    return res;
  },

  async updateProfile(payload: Partial<Pick<User, 'name' | 'dailyGoalHours' | 'major' | 'semester'>>): Promise<{
    user: User;
  }> {
    return apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },
};

export const taskApi = {
  async list(): Promise<StudyTask[]> {
    const res = await apiRequest<{ tasks: StudyTask[] }>('/api/tasks', { method: 'GET' });
    return res.tasks;
  },

  async create(payload: TaskPayload): Promise<StudyTask> {
    const res = await apiRequest<{ task: StudyTask }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.task;
  },

  async update(id: string, payload: Partial<TaskPayload>): Promise<StudyTask> {
    const res = await apiRequest<{ task: StudyTask }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.task;
  },

  async remove(id: string): Promise<void> {
    await apiRequest<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const subjectApi = {
  async list(): Promise<Subject[]> {
    const res = await apiRequest<{ subjects: Subject[] }>('/api/subjects', { method: 'GET' });
    return res.subjects;
  },

  async create(payload: SubjectPayload): Promise<Subject> {
    const res = await apiRequest<{ subject: Subject }>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.subject;
  },

  async update(id: string, payload: Partial<SubjectPayload>): Promise<Subject> {
    const res = await apiRequest<{ subject: Subject }>(`/api/subjects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.subject;
  },

  async remove(id: string): Promise<void> {
    await apiRequest<{ ok: boolean }>(`/api/subjects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
