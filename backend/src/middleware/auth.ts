import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../prisma.js';
import { config } from '../config.js';
import { AppError } from '../utils/http.js';
import { hmac, randomToken } from '../utils/crypto.js';

export const SESSION_COOKIE = 'zyicy_sid';
export const CSRF_COOKIE = 'zyicy_csrf';

export type AuthedRequest = Request & {
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    legalName: string;
    role: 'PARTY_A' | 'PARTY_B';
    themePreference: string;
  };
  sessionId: string;
  csrfToken: string;
};

function cookieOptions(httpOnly: boolean) {
  return {
    httpOnly,
    secure: config.cookieSecure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: config.sessionTtlHours * 60 * 60 * 1000,
  };
}

export async function createSession(userId: string, req: Request, res: Response) {
  const sessionId = randomToken(32);
  const csrfToken = randomToken(24);
  const expiresAt = new Date(Date.now() + config.sessionTtlHours * 60 * 60 * 1000);
  await prisma.session.create({
    data: {
      id: hmac(sessionId, config.sessionSecret),
      userId,
      csrfToken,
      expiresAt,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']?.slice(0, 300),
    },
  });
  res.cookie(SESSION_COOKIE, sessionId, cookieOptions(true));
  res.cookie(CSRF_COOKIE, csrfToken, cookieOptions(false));
  return { sessionId, csrfToken, expiresAt };
}

export async function destroySession(req: Request, res: Response) {
  const raw = req.cookies?.[SESSION_COOKIE];
  if (raw) {
    await prisma.session.deleteMany({ where: { id: hmac(raw, config.sessionSecret) } });
  }
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.clearCookie(CSRF_COOKIE, { path: '/' });
}

export async function loadSession(req: Request, _res: Response, next: NextFunction) {
  try {
    const raw = req.cookies?.[SESSION_COOKIE];
    if (!raw) return next();
    const session = await prisma.session.findUnique({
      where: { id: hmac(raw, config.sessionSecret) },
      include: { user: true },
    });
    if (!session || session.expiresAt.getTime() < Date.now() || !session.user.isActive) {
      if (session) await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      return next();
    }
    (req as AuthedRequest).user = {
      id: session.user.id,
      email: session.user.email,
      username: session.user.username,
      displayName: session.user.displayName,
      legalName: session.user.legalName,
      role: session.user.role,
      themePreference: session.user.themePreference,
    };
    (req as AuthedRequest).sessionId = session.id;
    (req as AuthedRequest).csrfToken = session.csrfToken;
    next();
  } catch (error) {
    next(error);
  }
}

export function authed(req: Request): AuthedRequest {
  return req as unknown as AuthedRequest;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!authed(req).user) {
    return next(new AppError(401, 'Authentication required'));
  }
  next();
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sessionReq = authed(req);
  if (!sessionReq.user) return next();
  const header = req.header('x-csrf-token');
  const cookie = req.cookies?.[CSRF_COOKIE];
  if (!header || !cookie || header !== cookie || header !== sessionReq.csrfToken) {
    return next(new AppError(403, 'Invalid CSRF token'));
  }
  next();
}
