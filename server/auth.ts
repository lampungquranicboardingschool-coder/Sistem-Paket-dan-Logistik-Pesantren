import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { AuthUser, RoleCode, StoredUser } from '../src/types.ts';

interface SessionRecord {
  userId: string;
  roleCode: RoleCode;
  expiresAt: number;
}

const sessions = new Map<string, SessionRecord>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Rate limiting map for login endpoint
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSession(user: StoredUser): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    userId: user.id,
    roleCode: user.roleCode,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

export function revokeSession(token: string): void {
  sessions.delete(token);
}

export function getSession(token: string): SessionRecord | null {
  const rec = sessions.get(token);
  if (!rec) return null;
  if (Date.now() > rec.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return rec;
}

export function sanitizeUser(user: StoredUser): AuthUser {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

export function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

export function requireAuth(
  getUserById: (id: string) => StoredUser | undefined,
  allowedRoles?: RoleCode[]
) {
  return (req: Request & { currentUser?: AuthUser; authToken?: string }, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const session = getSession(token);
    if (!session) {
      res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });
      return;
    }
    const user = getUserById(session.userId);
    if (!user || !user.isActive) {
      revokeSession(token);
      res.status(401).json({ error: 'Akun tidak aktif atau tidak ditemukan.' });
      return;
    }
    if (allowedRoles && !allowedRoles.includes(user.roleCode)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return;
    }
    req.currentUser = sanitizeUser(user);
    req.authToken = token;
    next();
  };
}
