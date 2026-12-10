import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getJwtSecret } from '../lib/crypto.ts';

export const SESSION_COOKIE_NAME = 'acad_workspace_session';

export interface VerifiedSession {
  uid: string;
  email: string;
  authMethod: 'firebase' | 'jwt';
}

export interface AuthRequest extends Request {
  authUser?: VerifiedSession;
}

export function signStudentJwt(payload: { uid: string; email: string }): string {
  return jwt.sign(
    { uid: payload.uid, email: payload.email, authMethod: 'jwt' },
    getJwtSecret(),
    { expiresIn: '7d' },
  );
}

export function verifyStudentJwt(token: string): VerifiedSession | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      uid?: string;
      email?: string;
    };
    if (!decoded || typeof decoded.uid !== 'string') return null;
    return {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      authMethod: 'jwt',
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

// Verify Origin matches Host/X-Forwarded-Host or X-Requested-With on cookie-authenticated mutations
function isTrustedMutationOrigin(req: Request): boolean {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  if (!origin) return true; // Same-origin fetch without Origin header or server test
  try {
    const originHost = new URL(origin).host;
    const expectedHost =
      (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
    return Boolean(expectedHost && originHost === expectedHost.split(',')[0].trim());
  } catch {
    return false;
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      // Try server-signed JWT first, then Firebase ID token
      const jwtUser = verifyStudentJwt(token);
      if (jwtUser) {
        req.authUser = jwtUser;
        next();
        return;
      }
      try {
        const decodedFirebase = await adminAuth.verifyIdToken(token);
        req.authUser = {
          uid: decodedFirebase.uid,
          email: decodedFirebase.email ?? '',
          authMethod: 'firebase',
        };
        next();
        return;
      } catch (err) {
        console.error('Bearer token verification failed:', err);
        res.status(401).json({ error: 'Unauthorized: Invalid token' });
        return;
      }
    }
  }

  // Fallback to HTTP-only session cookie
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    if (!isTrustedMutationOrigin(req)) {
      res.status(403).json({ error: 'Forbidden: Cross-origin request blocked' });
      return;
    }
    const jwtUser = verifyStudentJwt(cookieToken);
    if (jwtUser) {
      req.authUser = jwtUser;
      next();
      return;
    }
  }

  res.status(401).json({ error: 'Unauthorized: Sign in required' });
};

// Sliding-window in-memory rate limiter for API protection
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const record = rateLimitStore.get(key);

    if (!record || record.resetAt <= now) {
      rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (record.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before retrying.',
      });
      return;
    }

    record.count += 1;
    next();
  };
}
