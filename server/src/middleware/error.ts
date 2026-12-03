import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http-error.js';

const isDuplicateKey = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;

// Express recognises error handlers by their four parameters, so `_next` stays.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    const issues = err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    const first = issues[0];
    res.status(400).json({
      error: first ? `${first.path ? `${first.path}: ` : ''}${first.message}` : 'Invalid request.',
      issues,
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Photos can be at most 5 MB.' : 'The upload could not be read.';
    res.status(400).json({ error: message });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'The request body is not valid JSON.' });
    return;
  }
  if (isDuplicateKey(err)) {
    res.status(409).json({ error: 'That already exists.' });
    return;
  }
  if (err instanceof mongoose.Error.CastError || err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({ error: 'Invalid request.' });
    return;
  }

  if (env.NODE_ENV !== 'test') console.error(err);
  res.status(500).json({
    error: env.NODE_ENV === 'production' ? 'Something went wrong.' : String((err as Error)?.message ?? err),
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}.` });
}
