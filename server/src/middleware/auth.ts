import type { NextFunction, Request, Response } from 'express';
import { unauthorized } from '../lib/http-error.js';
import { readSession } from '../lib/session.js';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const userId = readSession(req);
  if (!userId) return next(unauthorized());
  req.userId = userId;
  next();
}

/** The signed-in user's id. Only call this behind requireAuth. */
export function currentUserId(req: Request): string {
  if (!req.userId) throw unauthorized();
  return req.userId;
}
