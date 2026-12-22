import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { AuthUser, RoleCode, StoredUser } from '../src/types.ts';

interface SessionPayload {
  userId: string;
  roleCode: RoleCode;
  exp: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const revokedTokens = new Set<string>();

// Rate limiting map for login endpoint
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    if (!password || !storedHash || typeof storedHash !== 'string') return false;
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, keyHex] = parts;
    if (!salt || !keyHex || keyHex.length % 2 !== 0) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
}

export function createSession(user: StoredUser): string {
  const payload: SessionPayload = {
    userId: user.id,
    roleCode: user.roleCode,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function revokeSession(token: string): void {
  revokedTokens.add(token);
  if (revokedTokens.size > 5000) {
    revokedTokens.clear();
  }
}

export function getSession(token: string): { userId: string; roleCode: RoleCode; expiresAt: number } | null {
  try {
    if (!token || revokedTokens.has(token)) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sig] = parts;
    if (!payloadB64 || !sig) return null;

    const expectedSig = signPayload(payloadB64);
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as SessionPayload;
    if (!payload?.userId || !payload?.exp || Date.now() > payload.exp) {
      return null;
    }
    return {
      userId: payload.userId,
      roleCode: payload.roleCode,
      expiresAt: payload.exp,
    };
  } catch {
    return null;
  }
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
  if (entry.count >= 40) return false;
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
