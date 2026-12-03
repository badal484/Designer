import type { Request } from 'express';
import { badRequest } from './http-error.js';

/**
 * Multipart requests can only carry strings, so structured fields travel as
 * one JSON string in `data` next to the file. JSON requests send them directly.
 */
export function fieldsOf(req: Request): unknown {
  const data: unknown = req.body?.data;
  if (typeof data !== 'string') return req.body ?? {};
  try {
    return JSON.parse(data);
  } catch {
    throw badRequest('The details sent with the photo could not be read.');
  }
}
