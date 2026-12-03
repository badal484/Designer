import { type Request, Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { notFound } from '../lib/http-error.js';
import { fieldsOf } from '../lib/multipart.js';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { createAiLimiter } from '../middleware/rate-limit.js';
import { checkImage, imageUpload } from '../middleware/upload.js';
import { Garment } from '../models/Garment.js';
import { Outfit } from '../models/Outfit.js';
import { OutfitPlan } from '../models/OutfitPlan.js';
import { CATEGORIES, FORMALITY, SEASONS } from '../models/wardrobe.js';
import type { Ai } from '../services/ai.js';
import type { ImageStore } from '../services/image-store.js';
import { tagGarment } from '../services/tagger.js';

const tagList = (max: number) =>
  z.array(z.string().trim().toLowerCase().min(1).max(30)).max(max).transform((list) => [...new Set(list)]);

const garmentSchema = z.object({
  name: z.string().trim().min(1, 'Give the item a name.').max(80),
  category: z.enum(CATEGORIES, 'Choose a category.'),
  colors: tagList(3).default([]),
  pattern: z.string().trim().max(40).default(''),
  seasons: z.array(z.enum(SEASONS)).max(SEASONS.length).default([]),
  occasions: tagList(6).default([]),
  formality: z.number().int().min(FORMALITY.min).max(FORMALITY.max).default(3),
  brand: z.string().trim().max(60).default(''),
  notes: z.string().trim().max(500).default(''),
  // What it cost, in rupees; used for cost per wear.
  price: z.number().min(0).max(10_000_000).nullable().default(null),
  aiTagged: z.boolean().default(false),
});

// For edits every field is optional, and absent fields keep their value.
const garmentUpdateSchema = z.object({
  ...garmentSchema.shape,
  colors: tagList(3),
  pattern: z.string().trim().max(40),
  seasons: z.array(z.enum(SEASONS)).max(SEASONS.length),
  occasions: tagList(6),
  formality: z.number().int().min(FORMALITY.min).max(FORMALITY.max),
  brand: z.string().trim().max(60),
  notes: z.string().trim().max(500),
  price: z.number().min(0).max(10_000_000).nullable(),
  aiTagged: z.boolean(),
  removeImage: z.boolean(),
}).partial();

const listQuerySchema = z.object({
  category: z.enum(CATEGORIES).optional(),
  q: z.string().trim().max(60).optional(),
});

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function findOwned(req: Request) {
  const id = req.params.id;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) throw notFound('Item not found.');
  return Garment.findOne({ _id: id, owner: currentUserId(req) });
}

export function wardrobeRouter({ ai, images }: { ai: Ai; images: ImageStore }): Router {
  const router = Router();
  router.use(requireAuth);
  const aiLimiter = createAiLimiter();

  const discard = (key: string | null | undefined) => {
    if (key) images.remove(key).catch((err: unknown) => console.warn('Could not delete image', key, err));
  };

  router.get('/', async (req, res) => {
    const { category, q } = listQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = { owner: currentUserId(req) };
    if (category) filter.category = category;
    if (q) {
      const pattern = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: pattern }, { brand: pattern }, { colors: pattern }, { occasions: pattern }];
    }
    const items = await Garment.find(filter).sort({ createdAt: -1 }).limit(500);
    res.json({ items });
  });

  // Suggests tags for a photo. Nothing is saved; the user reviews the result first.
  router.post('/tag', aiLimiter, imageUpload.single('image'), async (req, res) => {
    const image = await checkImage(req.file);
    const tags = await tagGarment(ai, image);
    res.json({ tags });
  });

  router.post('/', imageUpload.single('image'), async (req, res) => {
    const input = garmentSchema.parse(fieldsOf(req));
    const ownerId = currentUserId(req);
    const image = req.file ? await checkImage(req.file) : null;

    const key = image ? await images.save(ownerId, image.buffer, image.extension) : null;
    try {
      const item = await Garment.create({
        ...input,
        owner: ownerId,
        image: image && key ? { key, mimeType: image.mimeType } : null,
      });
      res.status(201).json({ item });
    } catch (err) {
      discard(key); // don't leave a photo behind for an item that was never saved
      throw err;
    }
  });

  router.patch('/:id', imageUpload.single('image'), async (req, res) => {
    const { removeImage, ...changes } = garmentUpdateSchema.parse(fieldsOf(req));
    const item = await findOwned(req);
    if (!item) throw notFound('Item not found.');

    const image = req.file ? await checkImage(req.file) : null;
    const previousKey = item.image?.key;
    const newKey = image ? await images.save(currentUserId(req), image.buffer, image.extension) : null;

    item.set(changes);
    if (image && newKey) item.image = { key: newKey, mimeType: image.mimeType };
    else if (removeImage) item.image = null;

    try {
      await item.save();
    } catch (err) {
      discard(newKey);
      throw err;
    }
    // Only delete the old photo once the item no longer points at it.
    if (previousKey && previousKey !== item.image?.key) discard(previousKey);
    res.json({ item });
  });

  router.delete('/:id', async (req, res) => {
    const id = req.params.id;
    if (!mongoose.isValidObjectId(id)) throw notFound('Item not found.');
    const item = await Garment.findOneAndDelete({ _id: id, owner: currentUserId(req) });
    if (!item) throw notFound('Item not found.');
    discard(item.image?.key);

    // Saved outfits drop the piece; outfits left with nothing are removed,
    // along with any days they were planned but not yet worn.
    const owner = currentUserId(req);
    await Outfit.updateMany({ owner, items: item._id }, { $pull: { items: item._id } });
    const empty = await Outfit.find({ owner, items: { $size: 0 } }).select('_id');
    if (empty.length) {
      const ids = empty.map((outfit) => outfit._id);
      await OutfitPlan.deleteMany({ owner, outfit: { $in: ids }, worn: false });
      await Outfit.deleteMany({ owner, _id: { $in: ids } });
    }
    res.status(204).end();
  });

  router.get('/:id/image', async (req, res) => {
    const item = await findOwned(req);
    if (!item?.image) throw notFound('Photo not found.');
    const bytes = await images.read(item.image.key);
    res
      .type(item.image.mimeType)
      .set('Cache-Control', 'private, max-age=3600')
      .send(bytes);
  });

  return router;
}
