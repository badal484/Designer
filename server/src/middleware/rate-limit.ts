import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const message = (text: string) => ({ error: text });

// Factories rather than shared instances: each app gets its own counters,
// so separate apps (and test cases) don't consume each other's limits.

/** Sign-in and sign-up attempts per IP, to slow down password guessing. */
export const createAuthLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: message('Too many attempts. Please wait a few minutes and try again.'),
  });

/**
 * AI calls cost money, so they are limited per signed-in user (not per IP,
 * which many students on one campus network would share).
 */
export const createAiLimiter = () =>
  rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req: Request) => req.userId ?? ipKeyGenerator(req.ip ?? ''),
    message: message('You are using the AI a lot right now. Please wait a minute.'),
  });
