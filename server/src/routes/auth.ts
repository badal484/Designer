import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError, unauthorized } from '../lib/http-error.js';
import { endSession, startSession } from '../lib/session.js';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { createAuthLimiter } from '../middleware/rate-limit.js';
import { User } from '../models/User.js';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so a wrong email takes as long
// as a wrong password and response times don't reveal who has an account.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const email = z.email('Enter a valid email address.').trim().toLowerCase();

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(60),
  email,
  password: z.string().min(8, 'Use at least 8 characters.').max(128),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(128),
});

export function authRouter(): Router {
  const router = Router();
  const authLimiter = createAuthLimiter();

  router.post('/register', authLimiter, async (req, res) => {
    const input = registerSchema.parse(req.body);
    if (await User.exists({ email: input.email })) {
      throw new HttpError(409, 'An account with this email already exists.');
    }
    // A second request for the same email can still slip past the check above;
    // the unique index rejects it and the error handler returns 409.
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
    });
    startSession(res, String(user._id));
    res.status(201).json({ user });
  });

  router.post('/login', authLimiter, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    const valid = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) throw unauthorized('Email or password is incorrect.');
    startSession(res, String(user._id));
    res.json({ user });
  });

  router.post('/logout', (_req, res) => {
    endSession(res);
    res.status(204).end();
  });

  router.get('/me', requireAuth, async (req, res) => {
    const user = await User.findById(currentUserId(req));
    if (!user) {
      // The account was deleted while the cookie was still valid.
      endSession(res);
      throw unauthorized();
    }
    res.json({ user });
  });

  return router;
}
