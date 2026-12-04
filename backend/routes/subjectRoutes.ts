import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { dbStore } from '../config/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../utils/auth.ts';
import type { SubjectRecord } from '../models/types.ts';

const router = Router();
const VALID_COLORS = new Set<SubjectRecord['color']>([
  'blue',
  'violet',
  'indigo',
  'emerald',
  'amber',
  'rose',
]);

router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const subjects = await dbStore.listSubjects(req.authUserId!);
    subjects.sort((a, b) => a.name.localeCompare(b.name));
    res.status(200).json({ subjects });
  } catch (err) {
    console.error('List subjects error:', err);
    res.status(500).json({ error: 'Failed to load subjects.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawName = body.name;
    const rawCode = body.code;
    const rawInstructor = body.instructor;
    const rawColor = body.color;
    const rawTarget = body.targetHoursPerWeek;

    if (typeof rawName !== 'string' || rawName.trim().length < 1 || rawName.trim().length > 60) {
      res.status(400).json({ error: 'Subject name must be between 1 and 60 characters.' });
      return;
    }

    const code = typeof rawCode === 'string' ? rawCode.trim().slice(0, 20) : '';
    const instructor = typeof rawInstructor === 'string' ? rawInstructor.trim().slice(0, 80) : '';
    const color =
      typeof rawColor === 'string' && VALID_COLORS.has(rawColor as SubjectRecord['color'])
        ? (rawColor as SubjectRecord['color'])
        : 'blue';

    const targetHoursPerWeek =
      rawTarget !== undefined ? Number(rawTarget) : 5;
    if (!Number.isFinite(targetHoursPerWeek) || targetHoursPerWeek < 1 || targetHoursPerWeek > 40) {
      res.status(400).json({ error: 'Weekly target hours must be between 1 and 40.' });
      return;
    }

    const subject: SubjectRecord = {
      id: crypto.randomUUID(),
      userId: req.authUserId!,
      name: rawName.trim(),
      code: code || 'COURSE',
      instructor: instructor || 'Faculty TBA',
      color,
      targetHoursPerWeek: Math.round(targetHoursPerWeek),
      createdAt: new Date().toISOString(),
    };

    await dbStore.createSubject(subject);
    res.status(201).json({ subject });
  } catch (err) {
    console.error('Create subject error:', err);
    res.status(500).json({ error: 'Failed to create subject.' });
  }
});

router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const subjectId = req.params.id;
    if (typeof subjectId !== 'string' || !subjectId) {
      res.status(400).json({ error: 'Invalid subject identifier.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const patch: Partial<Pick<SubjectRecord, 'name' | 'code' | 'instructor' | 'color' | 'targetHoursPerWeek'>> = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim().length < 1 || body.name.trim().length > 60) {
        res.status(400).json({ error: 'Subject name must be between 1 and 60 characters.' });
        return;
      }
      patch.name = body.name.trim();
    }

    if (body.code !== undefined) {
      if (typeof body.code !== 'string' || body.code.trim().length > 20) {
        res.status(400).json({ error: 'Course code must be 20 characters or fewer.' });
        return;
      }
      patch.code = body.code.trim() || 'COURSE';
    }

    if (body.instructor !== undefined) {
      if (typeof body.instructor !== 'string' || body.instructor.trim().length > 80) {
        res.status(400).json({ error: 'Instructor name must be 80 characters or fewer.' });
        return;
      }
      patch.instructor = body.instructor.trim() || 'Faculty TBA';
    }

    if (body.color !== undefined) {
      if (typeof body.color !== 'string' || !VALID_COLORS.has(body.color as SubjectRecord['color'])) {
        res.status(400).json({ error: 'Invalid subject color.' });
        return;
      }
      patch.color = body.color as SubjectRecord['color'];
    }

    if (body.targetHoursPerWeek !== undefined) {
      const hours = Number(body.targetHoursPerWeek);
      if (!Number.isFinite(hours) || hours < 1 || hours > 40) {
        res.status(400).json({ error: 'Weekly target hours must be between 1 and 40.' });
        return;
      }
      patch.targetHoursPerWeek = Math.round(hours);
    }

    const updated = await dbStore.updateSubject(req.authUserId!, subjectId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }

    res.status(200).json({ subject: updated });
  } catch (err) {
    console.error('Update subject error:', err);
    res.status(500).json({ error: 'Failed to update subject.' });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const subjectId = req.params.id;
    const deleted = await dbStore.deleteSubject(req.authUserId!, subjectId);
    if (!deleted) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    res.status(200).json({ ok: true, deletedId: subjectId });
  } catch (err) {
    console.error('Delete subject error:', err);
    res.status(500).json({ error: 'Failed to delete subject.' });
  }
});

export default router;
