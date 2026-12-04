import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { dbStore } from '../config/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../utils/auth.ts';
import type { TaskPriority, TaskRecord, TaskStatus } from '../models/types.ts';

const router = Router();

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const VALID_PRIORITIES = new Set<TaskPriority>(['High', 'Medium', 'Low']);
const VALID_STATUSES = new Set<TaskStatus>(['Pending', 'Completed']);

router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tasks = await dbStore.listTasks(req.authUserId!);
    tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.scheduledTime.localeCompare(b.scheduledTime));
    res.status(200).json({ tasks });
  } catch (err) {
    console.error('List tasks error:', err);
    res.status(500).json({ error: 'Failed to load study tasks.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawTitle = body.title;
    const rawDescription = body.description;
    const rawSubjectId = body.subjectId;
    const rawSubjectName = body.subjectName;
    const rawDueDate = body.dueDate;
    const rawScheduledTime = body.scheduledTime;
    const rawEstimatedMinutes = body.estimatedMinutes;
    const rawPriority = body.priority;
    const rawStatus = body.status;

    if (typeof rawTitle !== 'string' || rawTitle.trim().length < 1 || rawTitle.trim().length > 140) {
      res.status(400).json({ error: 'Task title is required and must be 140 characters or fewer.' });
      return;
    }

    if (rawDescription !== undefined && (typeof rawDescription !== 'string' || rawDescription.length > 1000)) {
      res.status(400).json({ error: 'Description must be 1000 characters or fewer.' });
      return;
    }

    if (typeof rawDueDate !== 'string' || !DATE_REGEX.test(rawDueDate)) {
      res.status(400).json({ error: 'Please select a valid due date (YYYY-MM-DD).' });
      return;
    }

    const scheduledTime =
      typeof rawScheduledTime === 'string' && TIME_REGEX.test(rawScheduledTime)
        ? rawScheduledTime
        : '09:00';

    const estimatedMinutes =
      rawEstimatedMinutes !== undefined ? Number(rawEstimatedMinutes) : 45;
    if (!Number.isFinite(estimatedMinutes) || estimatedMinutes < 5 || estimatedMinutes > 480) {
      res.status(400).json({ error: 'Estimated study duration must be between 5 and 480 minutes.' });
      return;
    }

    if (typeof rawPriority !== 'string' || !VALID_PRIORITIES.has(rawPriority as TaskPriority)) {
      res.status(400).json({ error: 'Priority must be High, Medium, or Low.' });
      return;
    }

    const status: TaskStatus =
      typeof rawStatus === 'string' && VALID_STATUSES.has(rawStatus as TaskStatus)
        ? (rawStatus as TaskStatus)
        : 'Pending';

    let subjectId = typeof rawSubjectId === 'string' ? rawSubjectId.trim() : '';
    let subjectName = typeof rawSubjectName === 'string' ? rawSubjectName.trim() : '';

    if (subjectId) {
      const subject = await dbStore.findSubjectById(req.authUserId!, subjectId);
      if (subject) {
        subjectName = subject.name;
      } else {
        subjectId = '';
      }
    }

    if (!subjectName) {
      subjectName = 'General Study';
    }

    const now = new Date().toISOString();
    const task: TaskRecord = {
      id: crypto.randomUUID(),
      userId: req.authUserId!,
      title: rawTitle.trim(),
      description: typeof rawDescription === 'string' ? rawDescription.trim() : '',
      subjectId,
      subjectName,
      dueDate: rawDueDate,
      scheduledTime,
      estimatedMinutes: Math.round(estimatedMinutes),
      priority: rawPriority as TaskPriority,
      status,
      completedAt: status === 'Completed' ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    await dbStore.createTask(task);
    res.status(201).json({ task });
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ error: 'Failed to create study task.' });
  }
});

async function handleUpdateTask(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const taskId = req.params.id;
    const existing = await dbStore.findTaskById(req.authUserId!, taskId);
    if (!existing) {
      res.status(404).json({ error: 'Study task not found.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const patch: Partial<TaskRecord> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.trim().length > 140) {
        res.status(400).json({ error: 'Task title must be between 1 and 140 characters.' });
        return;
      }
      patch.title = body.title.trim();
    }

    if (body.description !== undefined) {
      if (typeof body.description !== 'string' || body.description.length > 1000) {
        res.status(400).json({ error: 'Description must be 1000 characters or fewer.' });
        return;
      }
      patch.description = body.description.trim();
    }

    if (body.dueDate !== undefined) {
      if (typeof body.dueDate !== 'string' || !DATE_REGEX.test(body.dueDate)) {
        res.status(400).json({ error: 'Please select a valid due date (YYYY-MM-DD).' });
        return;
      }
      patch.dueDate = body.dueDate;
    }

    if (body.scheduledTime !== undefined) {
      if (typeof body.scheduledTime !== 'string' || !TIME_REGEX.test(body.scheduledTime)) {
        res.status(400).json({ error: 'Please enter a valid time (HH:mm).' });
        return;
      }
      patch.scheduledTime = body.scheduledTime;
    }

    if (body.estimatedMinutes !== undefined) {
      const mins = Number(body.estimatedMinutes);
      if (!Number.isFinite(mins) || mins < 5 || mins > 480) {
        res.status(400).json({ error: 'Estimated minutes must be between 5 and 480.' });
        return;
      }
      patch.estimatedMinutes = Math.round(mins);
    }

    if (body.priority !== undefined) {
      if (typeof body.priority !== 'string' || !VALID_PRIORITIES.has(body.priority as TaskPriority)) {
        res.status(400).json({ error: 'Priority must be High, Medium, or Low.' });
        return;
      }
      patch.priority = body.priority as TaskPriority;
    }

    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status as TaskStatus)) {
        res.status(400).json({ error: 'Status must be Pending or Completed.' });
        return;
      }
      patch.status = body.status as TaskStatus;
      if (body.status === 'Completed' && existing.status !== 'Completed') {
        patch.completedAt = new Date().toISOString();
      } else if (body.status === 'Pending') {
        patch.completedAt = null;
      }
    }

    if (body.subjectId !== undefined) {
      if (typeof body.subjectId !== 'string') {
        res.status(400).json({ error: 'Invalid subject identifier.' });
        return;
      }
      const trimmedId = body.subjectId.trim();
      if (trimmedId) {
        const subject = await dbStore.findSubjectById(req.authUserId!, trimmedId);
        if (subject) {
          patch.subjectId = subject.id;
          patch.subjectName = subject.name;
        }
      } else {
        patch.subjectId = '';
        patch.subjectName =
          typeof body.subjectName === 'string' && body.subjectName.trim()
            ? body.subjectName.trim().slice(0, 60)
            : 'General Study';
      }
    } else if (body.subjectName !== undefined && typeof body.subjectName === 'string') {
      patch.subjectName = body.subjectName.trim().slice(0, 60) || existing.subjectName;
    }

    const updated = await dbStore.updateTask(req.authUserId!, taskId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Study task not found.' });
      return;
    }

    res.status(200).json({ task: updated });
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ error: 'Failed to update study task.' });
  }
}

router.put('/:id', handleUpdateTask);
router.patch('/:id', handleUpdateTask);

router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const taskId = req.params.id;
    const deleted = await dbStore.deleteTask(req.authUserId!, taskId);
    if (!deleted) {
      res.status(404).json({ error: 'Study task not found.' });
      return;
    }
    res.status(200).json({ ok: true, deletedId: taskId });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ error: 'Failed to delete study task.' });
  }
});

export default router;
