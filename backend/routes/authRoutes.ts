import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { dbStore, seedStarterWorkspaceForUser } from '../config/db.ts';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  type AuthenticatedRequest,
} from '../utils/auth.ts';
import type { UserRecord } from '../models/types.ts';

const router = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawName = body.name;
    const rawEmail = body.email;
    const rawPassword = body.password;
    const rawLocalToday = body.localToday;

    if (typeof rawName !== 'string' || rawName.trim().length < 2 || rawName.trim().length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }

    if (
      typeof rawEmail !== 'string' ||
      rawEmail.trim().length > 120 ||
      !EMAIL_REGEX.test(rawEmail.trim().toLowerCase())
    ) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    if (typeof rawPassword !== 'string' || rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const email = rawEmail.trim().toLowerCase();
    const existing = await dbStore.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const newUser: UserRecord = {
      id: crypto.randomUUID(),
      name: rawName.trim(),
      email,
      passwordHash: hashPassword(rawPassword),
      dailyGoalHours: 4,
      major: 'Computer Science',
      semester: 'Fall 2026',
      createdAt: now,
    };

    await dbStore.createUser(newUser);
    const localToday = typeof rawLocalToday === 'string' ? rawLocalToday : undefined;
    await seedStarterWorkspaceForUser(newUser.id, localToday);

    const token = signSessionToken(newUser);
    setSessionCookie(req, res, token);
    const storageMode = await dbStore.getStorageMode();

    res.status(201).json({
      user: toPublicUser(newUser),
      token,
      storageMode,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawEmail = body.email;
    const rawPassword = body.password;

    if (typeof rawEmail !== 'string' || !EMAIL_REGEX.test(rawEmail.trim().toLowerCase())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (typeof rawPassword !== 'string' || rawPassword.length === 0) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const email = rawEmail.trim().toLowerCase();
    const user = await dbStore.findUserByEmail(email);
    if (!user || !verifyPassword(rawPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user);
    setSessionCookie(req, res, token);
    const storageMode = await dbStore.getStorageMode();

    res.status(200).json({
      user: toPublicUser(user),
      token,
      storageMode,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await dbStore.findUserById(req.authUserId!);
    if (!user) {
      clearSessionCookie(req, res);
      res.status(401).json({ error: 'Account not found. Please sign in again.' });
      return;
    }
    const storageMode = await dbStore.getStorageMode();
    res.status(200).json({
      user: toPublicUser(user),
      token: req.authToken,
      storageMode,
    });
  } catch (err) {
    console.error('Session check error:', err);
    res.status(500).json({ error: 'Unable to verify session.' });
  }
});

router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const patch: {
      name?: string;
      dailyGoalHours?: number;
      major?: string;
      semester?: string;
    } = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 80) {
        res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
        return;
      }
      patch.name = body.name.trim();
    }

    if (body.dailyGoalHours !== undefined) {
      const hours = Number(body.dailyGoalHours);
      if (!Number.isFinite(hours) || hours < 1 || hours > 16) {
        res.status(400).json({ error: 'Daily study goal must be between 1 and 16 hours.' });
        return;
      }
      patch.dailyGoalHours = Math.round(hours * 10) / 10;
    }

    if (body.major !== undefined) {
      if (typeof body.major !== 'string' || body.major.trim().length > 80) {
        res.status(400).json({ error: 'Major must be 80 characters or fewer.' });
        return;
      }
      patch.major = body.major.trim();
    }

    if (body.semester !== undefined) {
      if (typeof body.semester !== 'string' || body.semester.trim().length > 40) {
        res.status(400).json({ error: 'Semester label must be 40 characters or fewer.' });
        return;
      }
      patch.semester = body.semester.trim();
    }

    const updated = await dbStore.updateUser(req.authUserId!, patch);
    if (!updated) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    res.status(200).json({ user: toPublicUser(updated) });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

router.post('/logout', (req: Request, res: Response) => {
  clearSessionCookie(req, res);
  res.status(200).json({ ok: true });
});

export default router;
