import { type Request, Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/http-error.js';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { createAiLimiter } from '../middleware/rate-limit.js';
import { Garment } from '../models/Garment.js';
import { Outfit } from '../models/Outfit.js';
import { OutfitPlan } from '../models/OutfitPlan.js';
import { User } from '../models/User.js';
import type { Category } from '../models/wardrobe.js';
import type { Ai } from '../services/ai.js';
import { checkOutfit } from '../services/outfit-rules.js';
import { generateOutfits } from '../services/stylist.js';
import { loadPieces } from '../services/wardrobe-data.js';
import type { WeatherService } from '../services/weather.js';

const objectId = z.string().refine((value) => mongoose.isValidObjectId(value), 'Invalid id.');

const generateSchema = z.object({
  occasion: z.string().trim().min(1).max(60).default('Everyday'),
  city: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(200).optional(),
  avoid: z.array(z.array(objectId).max(8)).max(20).default([]),
});

const saveSchema = z.object({
  title: z.string().trim().min(1, 'Give the outfit a name.').max(80),
  itemIds: z.array(objectId).min(1).max(8),
  occasion: z.string().trim().max(40).default(''),
  reason: z.string().trim().max(400).default(''),
  source: z.enum(['ai', 'manual']).default('manual'),
  favorite: z.boolean().default(false),
});

const updateSchema = z.object({
  title: z.string().trim().min(1).max(80),
  favorite: z.boolean(),
}).partial();

const ITEM_FIELDS = 'name category colors image';

function outfitId(req: Request): string {
  const id = req.params.id;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) throw notFound('Outfit not found.');
  return id;
}

export function outfitsRouter({ ai, weather }: { ai: Ai; weather: WeatherService }): Router {
  const router = Router();
  router.use(requireAuth);
  const aiLimiter = createAiLimiter();

  // Suggests outfits from the user's own clothes. Nothing is saved.
  router.post('/generate', aiLimiter, async (req, res) => {
    const input = generateSchema.parse(req.body ?? {});
    const ownerId = currentUserId(req);
    const [pieces, user] = await Promise.all([loadPieces(ownerId), User.findById(ownerId).select('city')]);
    const city = input.city ?? user?.city ?? '';
    const forecast = city ? await weather.forCity(city) : null;

    const outfits = await generateOutfits(ai, {
      pieces,
      occasion: input.occasion,
      weather: forecast,
      notes: input.notes,
      avoid: input.avoid,
    });
    const used = new Set(outfits.flatMap((outfit) => outfit.itemIds));
    const items = await Garment.find({ _id: { $in: [...used] }, owner: ownerId }).select(ITEM_FIELDS);
    res.json({ outfits, items, weather: forecast });
  });

  router.get('/', async (req, res) => {
    const outfits = await Outfit.find({ owner: currentUserId(req) })
      .sort({ favorite: -1, createdAt: -1 })
      .limit(200)
      .populate('items', ITEM_FIELDS);
    res.json({ outfits });
  });

  router.post('/', async (req, res) => {
    const input = saveSchema.parse(req.body);
    const ownerId = currentUserId(req);
    const itemIds = [...new Set(input.itemIds)];
    const garments = await Garment.find({ _id: { $in: itemIds }, owner: ownerId }).select('category');
    if (garments.length !== itemIds.length) throw badRequest('Some of those pieces are no longer in your wardrobe.');

    const verdict = checkOutfit(garments.map((garment) => ({ id: String(garment._id), category: garment.category as Category })));
    if (!verdict.ok) throw badRequest(verdict.reason);

    const { itemIds: _requested, ...details } = input;
    const outfit = await Outfit.create({ ...details, items: itemIds, owner: ownerId });
    await outfit.populate('items', ITEM_FIELDS);
    res.status(201).json({ outfit });
  });

  router.patch('/:id', async (req, res) => {
    const changes = updateSchema.parse(req.body);
    const outfit = await Outfit.findOneAndUpdate({ _id: outfitId(req), owner: currentUserId(req) }, { $set: changes }, { returnDocument: 'after' }).populate(
      'items',
      ITEM_FIELDS,
    );
    if (!outfit) throw notFound('Outfit not found.');
    res.json({ outfit });
  });

  router.delete('/:id', async (req, res) => {
    const ownerId = currentUserId(req);
    const outfit = await Outfit.findOneAndDelete({ _id: outfitId(req), owner: ownerId });
    if (!outfit) throw notFound('Outfit not found.');
    // Days planned with it are cleared, but wear counts already recorded stay.
    await OutfitPlan.deleteMany({ owner: ownerId, outfit: outfit._id, worn: false });
    res.status(204).end();
  });

  return router;
}
