import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { MongoClient, type Collection, type Db } from 'mongodb';
import type { SubjectRecord, TaskRecord, UserRecord } from '../models/types.ts';

interface FileDatabaseSchema {
  users: UserRecord[];
  subjects: SubjectRecord[];
  tasks: TaskRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'backend', 'data');
const DATA_FILE = path.join(DATA_DIR, 'studymate-db.json');

let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;
let mongoChecked = false;

async function getMongoDb(): Promise<Db | null> {
  if (mongoChecked) return mongoDb;
  mongoChecked = true;

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    return null;
  }

  try {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 });
    await client.connect();
    await client.db().command({ ping: 1 });
    mongoClient = client;
    mongoDb = client.db();
    await mongoDb.collection<UserRecord>('users').createIndex({ email: 1 }, { unique: true });
    await mongoDb.collection<SubjectRecord>('subjects').createIndex({ userId: 1 });
    await mongoDb.collection<TaskRecord>('tasks').createIndex({ userId: 1 });
    console.log('Connected to MongoDB for StudyMate persistence.');
    return mongoDb;
  } catch (err) {
    console.warn('MongoDB unavailable, using persistent local JSON store:', (err as Error).message);
    if (mongoClient) {
      await mongoClient.close().catch(() => {});
      mongoClient = null;
    }
    mongoDb = null;
    return null;
  }
}

function ensureLocalStore(): FileDatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const empty: FileDatabaseSchema = { users: [], subjects: [], tasks: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FileDatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
  } catch {
    const fallback: FileDatabaseSchema = { users: [], subjects: [], tasks: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function saveLocalStore(data: FileDatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

function stripMongoId<T extends object>(doc: T & { _id?: unknown }): T {
  const { _id: _unused, ...rest } = doc;
  return rest as T;
}

export const dbStore = {
  async getStorageMode(): Promise<'mongodb' | 'local'> {
    const db = await getMongoDb();
    return db ? 'mongodb' : 'local';
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const db = await getMongoDb();
    if (db) {
      const col: Collection<UserRecord> = db.collection('users');
      const doc = await col.findOne({ email: normalized });
      return doc ? stripMongoId(doc) : null;
    }
    const store = ensureLocalStore();
    return store.users.find((u) => u.email === normalized) ?? null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    const db = await getMongoDb();
    if (db) {
      const doc = await db.collection<UserRecord>('users').findOne({ id });
      return doc ? stripMongoId(doc) : null;
    }
    const store = ensureLocalStore();
    return store.users.find((u) => u.id === id) ?? null;
  },

  async createUser(user: UserRecord): Promise<UserRecord> {
    const db = await getMongoDb();
    if (db) {
      await db.collection<UserRecord>('users').insertOne({ ...user });
      return user;
    }
    const store = ensureLocalStore();
    store.users.push(user);
    saveLocalStore(store);
    return user;
  },

  async updateUser(
    id: string,
    patch: Partial<Pick<UserRecord, 'name' | 'dailyGoalHours' | 'major' | 'semester'>>
  ): Promise<UserRecord | null> {
    const db = await getMongoDb();
    if (db) {
      const res = await db
        .collection<UserRecord>('users')
        .findOneAndUpdate({ id }, { $set: patch }, { returnDocument: 'after' });
      return res ? stripMongoId(res) : null;
    }
    const store = ensureLocalStore();
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    store.users[idx] = { ...store.users[idx], ...patch };
    saveLocalStore(store);
    return store.users[idx];
  },

  async listSubjects(userId: string): Promise<SubjectRecord[]> {
    const db = await getMongoDb();
    if (db) {
      const docs = await db.collection<SubjectRecord>('subjects').find({ userId }).toArray();
      return docs.map(stripMongoId);
    }
    const store = ensureLocalStore();
    return store.subjects.filter((s) => s.userId === userId);
  },

  async findSubjectById(userId: string, subjectId: string): Promise<SubjectRecord | null> {
    const db = await getMongoDb();
    if (db) {
      const doc = await db.collection<SubjectRecord>('subjects').findOne({ id: subjectId, userId });
      return doc ? stripMongoId(doc) : null;
    }
    const store = ensureLocalStore();
    return store.subjects.find((s) => s.id === subjectId && s.userId === userId) ?? null;
  },

  async createSubject(subject: SubjectRecord): Promise<SubjectRecord> {
    const db = await getMongoDb();
    if (db) {
      await db.collection<SubjectRecord>('subjects').insertOne({ ...subject });
      return subject;
    }
    const store = ensureLocalStore();
    store.subjects.push(subject);
    saveLocalStore(store);
    return subject;
  },

  async createSubjectsBulk(subjects: SubjectRecord[]): Promise<void> {
    if (subjects.length === 0) return;
    const db = await getMongoDb();
    if (db) {
      await db.collection<SubjectRecord>('subjects').insertMany(subjects.map((s) => ({ ...s })));
      return;
    }
    const store = ensureLocalStore();
    store.subjects.push(...subjects);
    saveLocalStore(store);
  },

  async updateSubject(
    userId: string,
    subjectId: string,
    patch: Partial<Pick<SubjectRecord, 'name' | 'code' | 'instructor' | 'color' | 'targetHoursPerWeek'>>
  ): Promise<SubjectRecord | null> {
    const db = await getMongoDb();
    if (db) {
      const res = await db
        .collection<SubjectRecord>('subjects')
        .findOneAndUpdate({ id: subjectId, userId }, { $set: patch }, { returnDocument: 'after' });
      if (res && patch.name) {
        await db
          .collection<TaskRecord>('tasks')
          .updateMany({ userId, subjectId }, { $set: { subjectName: patch.name } });
      }
      return res ? stripMongoId(res) : null;
    }
    const store = ensureLocalStore();
    const idx = store.subjects.findIndex((s) => s.id === subjectId && s.userId === userId);
    if (idx === -1) return null;
    store.subjects[idx] = { ...store.subjects[idx], ...patch };
    if (patch.name) {
      store.tasks = store.tasks.map((t) =>
        t.userId === userId && t.subjectId === subjectId ? { ...t, subjectName: patch.name! } : t
      );
    }
    saveLocalStore(store);
    return store.subjects[idx];
  },

  async deleteSubject(userId: string, subjectId: string): Promise<boolean> {
    const db = await getMongoDb();
    if (db) {
      const res = await db.collection<SubjectRecord>('subjects').deleteOne({ id: subjectId, userId });
      return res.deletedCount > 0;
    }
    const store = ensureLocalStore();
    const before = store.subjects.length;
    store.subjects = store.subjects.filter((s) => !(s.id === subjectId && s.userId === userId));
    if (store.subjects.length === before) return false;
    saveLocalStore(store);
    return true;
  },

  async listTasks(userId: string): Promise<TaskRecord[]> {
    const db = await getMongoDb();
    if (db) {
      const docs = await db.collection<TaskRecord>('tasks').find({ userId }).toArray();
      return docs.map(stripMongoId);
    }
    const store = ensureLocalStore();
    return store.tasks.filter((t) => t.userId === userId);
  },

  async findTaskById(userId: string, taskId: string): Promise<TaskRecord | null> {
    const db = await getMongoDb();
    if (db) {
      const doc = await db.collection<TaskRecord>('tasks').findOne({ id: taskId, userId });
      return doc ? stripMongoId(doc) : null;
    }
    const store = ensureLocalStore();
    return store.tasks.find((t) => t.id === taskId && t.userId === userId) ?? null;
  },

  async createTask(task: TaskRecord): Promise<TaskRecord> {
    const db = await getMongoDb();
    if (db) {
      await db.collection<TaskRecord>('tasks').insertOne({ ...task });
      return task;
    }
    const store = ensureLocalStore();
    store.tasks.push(task);
    saveLocalStore(store);
    return task;
  },

  async createTasksBulk(tasks: TaskRecord[]): Promise<void> {
    if (tasks.length === 0) return;
    const db = await getMongoDb();
    if (db) {
      await db.collection<TaskRecord>('tasks').insertMany(tasks.map((t) => ({ ...t })));
      return;
    }
    const store = ensureLocalStore();
    store.tasks.push(...tasks);
    saveLocalStore(store);
  },

  async updateTask(
    userId: string,
    taskId: string,
    patch: Partial<
      Pick<
        TaskRecord,
        | 'title'
        | 'description'
        | 'subjectId'
        | 'subjectName'
        | 'dueDate'
        | 'scheduledTime'
        | 'estimatedMinutes'
        | 'priority'
        | 'status'
        | 'completedAt'
        | 'updatedAt'
      >
    >
  ): Promise<TaskRecord | null> {
    const db = await getMongoDb();
    if (db) {
      const res = await db
        .collection<TaskRecord>('tasks')
        .findOneAndUpdate({ id: taskId, userId }, { $set: patch }, { returnDocument: 'after' });
      return res ? stripMongoId(res) : null;
    }
    const store = ensureLocalStore();
    const idx = store.tasks.findIndex((t) => t.id === taskId && t.userId === userId);
    if (idx === -1) return null;
    store.tasks[idx] = { ...store.tasks[idx], ...patch };
    saveLocalStore(store);
    return store.tasks[idx];
  },

  async deleteTask(userId: string, taskId: string): Promise<boolean> {
    const db = await getMongoDb();
    if (db) {
      const res = await db.collection<TaskRecord>('tasks').deleteOne({ id: taskId, userId });
      return res.deletedCount > 0;
    }
    const store = ensureLocalStore();
    const before = store.tasks.length;
    store.tasks = store.tasks.filter((t) => !(t.id === taskId && t.userId === userId));
    if (store.tasks.length === before) return false;
    saveLocalStore(store);
    return true;
  },
};

function addDays(baseIso: string, delta: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export async function seedStarterWorkspaceForUser(userId: string, localToday?: string): Promise<void> {
  const today =
    typeof localToday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(localToday)
      ? localToday
      : new Date().toISOString().slice(0, 10);

  const now = new Date().toISOString();

  const subjects: SubjectRecord[] = [
    {
      id: crypto.randomUUID(),
      userId,
      name: 'Data Structures & Algorithms',
      code: 'CS-204',
      instructor: 'Prof. Elena Vance',
      color: 'blue',
      targetHoursPerWeek: 8,
      createdAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      name: 'Linear Algebra',
      code: 'MATH-221',
      instructor: 'Dr. Marcus Chen',
      color: 'violet',
      targetHoursPerWeek: 6,
      createdAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      name: 'Cognitive Psychology',
      code: 'PSY-110',
      instructor: 'Prof. Sarah Jenkins',
      color: 'indigo',
      targetHoursPerWeek: 5,
      createdAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      name: 'Academic Writing',
      code: 'ENG-105',
      instructor: 'Dr. Claire Bennett',
      color: 'emerald',
      targetHoursPerWeek: 4,
      createdAt: now,
    },
  ];

  const tasks: TaskRecord[] = [
    {
      id: crypto.randomUUID(),
      userId,
      title: 'Implement Red-Black Tree balancing lab',
      description: 'Complete insertion and rotation test cases for CS-204 Lab 5.',
      subjectId: subjects[0].id,
      subjectName: subjects[0].name,
      dueDate: today,
      scheduledTime: '09:30',
      estimatedMinutes: 90,
      priority: 'High',
      status: 'Pending',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      title: 'Eigenvalues & Diagonalization problem set',
      description: 'Solve odd-numbered exercises in Chapter 5.2 and review proof steps.',
      subjectId: subjects[1].id,
      subjectName: subjects[1].name,
      dueDate: today,
      scheduledTime: '14:00',
      estimatedMinutes: 60,
      priority: 'Medium',
      status: 'Pending',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      title: 'Working memory seminar reading',
      description: 'Annotate Baddeley & Hitch paper before tomorrow lecture.',
      subjectId: subjects[2].id,
      subjectName: subjects[2].name,
      dueDate: addDays(today, -1),
      scheduledTime: '11:00',
      estimatedMinutes: 45,
      priority: 'High',
      status: 'Pending',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      title: 'Literature review outline draft',
      description: 'Finalize thesis statement and five peer-reviewed citations.',
      subjectId: subjects[3].id,
      subjectName: subjects[3].name,
      dueDate: addDays(today, -1),
      scheduledTime: '16:00',
      estimatedMinutes: 50,
      priority: 'Medium',
      status: 'Completed',
      completedAt: addDays(today, -1) + 'T17:15:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      title: 'Graph traversal complexity quiz prep',
      description: 'Review BFS/DFS runtime proofs and practice topological sort.',
      subjectId: subjects[0].id,
      subjectName: subjects[0].name,
      dueDate: addDays(today, 2),
      scheduledTime: '10:30',
      estimatedMinutes: 60,
      priority: 'Low',
      status: 'Completed',
      completedAt: today + 'T08:40:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      userId,
      title: 'Orthogonal projections practice exam',
      description: 'Timed 45-minute mock section covering Gram-Schmidt process.',
      subjectId: subjects[1].id,
      subjectName: subjects[1].name,
      dueDate: addDays(today, 3),
      scheduledTime: '15:30',
      estimatedMinutes: 45,
      priority: 'Medium',
      status: 'Pending',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  await dbStore.createSubjectsBulk(subjects);
  await dbStore.createTasksBulk(tasks);
}
