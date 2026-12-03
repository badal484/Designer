import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/http-error.js';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { Garment } from '../models/Garment.js';
import { Outfit } from '../models/Outfit.js';
import { OutfitPlan } from '../models/OutfitPlan.js';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Not a real date.');

const MAX_RANGE_DAYS = 62;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

const populateOutfit = { path: 'outfit', populate: { path: 'items', select: 'name category colors image' } };

export function plannerRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  // GET /api/planner?from=2026-12-01&to=2026-12-07
  router.get('/', async (req, res) => {
    const { from, to } = z.object({ from: isoDate, to: isoDate }).parse(req.query);
    if (from > to || dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS) throw badRequest(`Choose a range of at most ${MAX_RANGE_DAYS} days.`);
    const plans = await OutfitPlan.find({ owner: currentUserId(req), date: { $gte: from, $lte: to } })
      .sort({ date: 1 })
      .populate(populateOutfit);
    res.json({ plans });
  });

  // PUT /api/planner/:date { outfitId }: plan (or change) the outfit for a day.
  router.put('/:date', async (req, res) => {
    const date = isoDate.parse(req.params.date);
    const { outfitId } = z.object({ outfitId: z.string().refine((id) => mongoose.isValidObjectId(id), 'Choose a saved outfit.') }).parse(req.body);
    const ownerId = currentUserId(req);
    if (!(await Outfit.exists({ _id: outfitId, owner: ownerId }))) throw notFound('Outfit not found.');

    // A day already marked as worn keeps its outfit, so wear counts stay true.
    const plan = await OutfitPlan.findOneAndUpdate(
      { owner: ownerId, date, worn: false },
      { $set: { outfit: outfitId }, $setOnInsert: { owner: ownerId, date } },
      { upsert: true, returnDocument: 'after', runValidators: true },
    ).catch((err: unknown) => {
      // The upsert collides with the unique index when the day exists and is worn.
      if ((err as { code?: number }).code === 11000) throw badRequest('That day is marked as worn. Unmark it before changing the outfit.');
      throw err;
    });
    await plan.populate(populateOutfit);
    res.json({ plan });
  });

  router.delete('/:date', async (req, res) => {
    const date = isoDate.parse(req.params.date);
    const ownerId = currentUserId(req);
    const plan = await OutfitPlan.findOne({ owner: ownerId, date });
    if (!plan) throw notFound('Nothing is planned for that day.');
    if (plan.worn) throw badRequest('That day is marked as worn. Unmark it first.');
    await plan.deleteOne();
    res.status(204).end();
  });

  /**
   * POST /api/planner/:date/worn { worn }: marks the day worn and counts a
   * wear for each piece. The flag flips in one conditional update, so a
   * double click or two tabs can never count the same day twice.
   */
  router.post('/:date/worn', async (req, res) => {
    const date = isoDate.parse(req.params.date);
    const { worn } = z.object({ worn: z.boolean() }).parse(req.body);
    const ownerId = currentUserId(req);

    // Local dates can run up to a day ahead of UTC.
    const latestToday = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    if (worn && date > latestToday) throw badRequest("You can't mark a future day as worn.");

    const flipped = await OutfitPlan.findOneAndUpdate({ owner: ownerId, date, worn: !worn }, { $set: { worn } }, { returnDocument: 'after' });
    if (flipped) {
      const outfit = await Outfit.findOne({ _id: flipped.outfit, owner: ownerId }).select('items');
      const filter = { _id: { $in: outfit?.items ?? [] }, owner: ownerId };
      if (worn) {
        await Garment.updateMany(filter, { $inc: { wearCount: 1 }, $max: { lastWornAt: new Date(`${date}T12:00:00Z`) } });
      } else {
        await Garment.updateMany({ ...filter, wearCount: { $gt: 0 } }, { $inc: { wearCount: -1 } });
      }
    }

    // Either we flipped it, or it was already in the requested state.
    const plan = await OutfitPlan.findOne({ owner: ownerId, date }).populate(populateOutfit);
    if (!plan) throw notFound('Nothing is planned for that day.');
    res.json({ plan });
  });

  return router;
}
