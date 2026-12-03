import { Router } from 'express';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/http-error.js';
import { endSession } from '../lib/session.js';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { createAiLimiter } from '../middleware/rate-limit.js';
import { Conversation, Message } from '../models/Chat.js';
import { Garment } from '../models/Garment.js';
import { Outfit } from '../models/Outfit.js';
import { OutfitPlan } from '../models/OutfitPlan.js';
import { User } from '../models/User.js';
import type { Ai } from '../services/ai.js';
import type { ImageStore } from '../services/image-store.js';
import { planShopping } from '../services/shopping.js';
import { loadPieces } from '../services/wardrobe-data.js';
import type { WeatherService } from '../services/weather.js';

export function weatherRouter({ weather }: { weather: WeatherService }): Router {
  const router = Router();
  router.use(requireAuth);

  // GET /api/weather?city=Pune. Falls back to the city saved on the account.
  router.get('/', async (req, res) => {
    const { city } = z.object({ city: z.string().trim().max(60).optional() }).parse(req.query);
    const user = city ? null : await User.findById(currentUserId(req)).select('city');
    const name = city || user?.city;
    if (!name) {
      res.json({ weather: null });
      return;
    }
    const forecast = await weather.forCity(name);
    res.json({ weather: forecast });
  });

  return router;
}

export function shoppingRouter({ ai }: { ai: Ai }): Router {
  const router = Router();
  router.use(requireAuth);

  router.post('/plan', createAiLimiter(), async (req, res) => {
    const input = z
      .object({
        budget: z.number().int().min(500, 'Budgets start at ₹500.').max(500_000),
        goal: z.string().trim().max(200).default(''),
      })
      .parse(req.body);
    const plan = await planShopping(ai, { ...input, pieces: await loadPieces(currentUserId(req)) });
    res.json({ plan });
  });

  return router;
}

export function accountRouter({ images }: { images: ImageStore }): Router {
  const router = Router();
  router.use(requireAuth);

  router.patch('/', async (req, res) => {
    const changes = z
      .object({ name: z.string().trim().min(1, 'Enter your name.').max(60), city: z.string().trim().max(60) })
      .partial()
      .parse(req.body);
    const user = await User.findByIdAndUpdate(currentUserId(req), { $set: changes }, { returnDocument: 'after', runValidators: true });
    if (!user) throw notFound('Account not found.');
    res.json({ user });
  });

  /** Everything stored about the user, as JSON (right to data portability). */
  router.get('/export', async (req, res) => {
    const owner = currentUserId(req);
    const [user, garments, outfits, plans, conversations, messages] = await Promise.all([
      User.findById(owner),
      Garment.find({ owner }),
      Outfit.find({ owner }),
      OutfitPlan.find({ owner }),
      Conversation.find({ owner }),
      Message.find({ owner }).sort({ createdAt: 1 }),
    ]);
    res
      .set('Content-Disposition', `attachment; filename="styloom-export-${new Date().toISOString().slice(0, 10)}.json"`)
      .json({ exportedAt: new Date().toISOString(), user, garments, outfits, plans, conversations, messages });
  });

  /** Deletes the account and everything in it. The user retypes their email to confirm. */
  router.delete('/', async (req, res) => {
    const owner = currentUserId(req);
    const { email } = z.object({ email: z.string().trim().toLowerCase() }).parse(req.body);
    const user = await User.findById(owner);
    if (!user) throw notFound('Account not found.');
    if (email !== user.email) throw badRequest('That email does not match this account.');

    await images.removeAllForOwner(owner);
    await Promise.all([
      Garment.deleteMany({ owner }),
      Outfit.deleteMany({ owner }),
      OutfitPlan.deleteMany({ owner }),
      Conversation.deleteMany({ owner }),
      Message.deleteMany({ owner }),
    ]);
    // The user record goes last: until then a retry can finish the job.
    await user.deleteOne();
    endSession(res);
    res.status(204).end();
  });

  return router;
}
