import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { PublicUser, UserRecord } from '../models/types.ts';

const SESSION_COOKIE_NAME = 'studymate_session';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Ephemeral fallback secret per server process when SESSION_SECRET is unset
const PROCESS_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (typeof envSecret === 'string' && envSecret.trim().length >= 16) {
    return envSecret.trim();
  }
  return PROCESS_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;

  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface SessionPayload {
  sub: string;
  email: string;
  exp: number;
}

export function signSessionToken(user: Pick<UserRecord, 'id' | 'email'>): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase() === 'https';

  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(TOKEN_TTL_MS / 1000)}`,
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase() === 'https';

  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    dailyGoalHours: user.dailyGoalHours,
    major: user.major,
    semester: user.semester,
    createdAt: user.createdAt,
  };
}

export interface AuthenticatedRequest extends Request {
  authUserId?: string;
  authToken?: string;
  authSource?: 'bearer' | 'cookie';
}

export function extractAuthFromRequest(req: Request): {
  userId: string;
  token: string;
  source: 'bearer' | 'cookie';
} | null {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (payload) {
      return { userId: payload.sub, token, source: 'bearer' };
    }
  }

  const cookies = parseCookies(req.get('cookie'));
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const payload = verifySessionToken(cookieToken);
    if (payload) {
      return { userId: payload.sub, token: cookieToken, source: 'cookie' };
    }
  }

  return null;
}

function isMutatingMethod(method: string): boolean {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
}

function isTrustedOriginOrCustomHeader(req: Request): boolean {
  if (req.get('x-requested-with') === 'StudyMate') {
    return true;
  }
  const origin = req.get('origin');
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (!origin || !expectedHost) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === expectedHost;
  } catch {
    return false;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const extracted = extractAuthFromRequest(req);
  if (!extracted) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  if (extracted.source === 'cookie' && isMutatingMethod(req.method)) {
    if (!isTrustedOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  req.authUserId = extracted.userId;
  req.authToken = extracted.token;
  req.authSource = extracted.source;
  next();
}
