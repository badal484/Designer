import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { env } from '../config/env.js';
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

const googleSchema = z.object({
  credential: z.string().min(1, 'Google credential is required.'),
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
    const valid = user?.passwordHash ? await bcrypt.compare(input.password, user.passwordHash) : await bcrypt.compare(input.password, DUMMY_HASH);
    if (!user || !valid) throw unauthorized('Email or password is incorrect.');
    startSession(res, String(user._id));
    res.json({ user });
  });

  router.post('/google', authLimiter, async (req, res) => {
    const { credential } = googleSchema.parse(req.body);
    if (!env.GOOGLE_CLIENT_ID) {
      throw new HttpError(500, 'Google OAuth is not configured on the server.');
    }

    const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);
    let payload;
    try {
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch {
      throw unauthorized('Invalid or expired Google sign-in.');
    }

    const googleId = payload?.sub;
    const googleEmail = payload?.email?.toLowerCase();
    if (!googleId || !googleEmail) {
      throw unauthorized('Google account details are incomplete.');
    }

    let user = await User.findOne({ googleId });
    if (!user && payload?.email_verified) {
      user = await User.findOne({ email: googleEmail });
      if (user) {
        user.googleId = googleId;
        await user.save();
      }
    }

    if (!user) {
      user = await User.create({
        name: payload?.name?.trim().slice(0, 60) || googleEmail.split('@')[0],
        email: googleEmail,
        googleId,
      });
    }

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
