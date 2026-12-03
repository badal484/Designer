import type { CookieOptions, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const SESSION_COOKIE = 'styloom_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

// httpOnly keeps the token away from page scripts (XSS); SameSite=Lax stops
// other sites from sending it on cross-site POSTs (CSRF).
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
};

export function startSession(res: Response, userId: string): void {
  const token = jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    expiresIn: SESSION_TTL_SECONDS,
    algorithm: 'HS256',
  });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_SECONDS * 1000 });
}

export function endSession(res: Response): void {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

/** The user id from a valid session cookie, or null. */
export function readSession(req: Request): string | null {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string' || !token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}
