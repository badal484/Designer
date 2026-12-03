import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/http-error.js';
import { fieldsOf } from '../lib/multipart.js';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { createAiLimiter } from '../middleware/rate-limit.js';
import { checkImage, imageUpload } from '../middleware/upload.js';
import { Garment } from '../models/Garment.js';
import { User } from '../models/User.js';
import type { Ai } from '../services/ai.js';
import type { ImageStore } from '../services/image-store.js';
import { analyzePalette, outfitFeedback, tryOnPrompt } from '../services/studio.js';

/** Photo-based AI tools. Uploaded photos are analysed and then discarded, never stored. */
export function studioRouter({ ai, images }: { ai: Ai; images: ImageStore }): Router {
  const router = Router();
  router.use(requireAuth);
  const aiLimiter = createAiLimiter();

  router.post('/feedback', aiLimiter, imageUpload.single('photo'), async (req, res) => {
    const { occasion } = z.object({ occasion: z.string().trim().max(60).default('') }).parse(fieldsOf(req));
    const photo = await checkImage(req.file);
    const feedback = await outfitFeedback(ai, photo, occasion);
    res.json({ feedback });
  });

  router.post('/palette', aiLimiter, imageUpload.single('photo'), async (req, res) => {
    const photo = await checkImage(req.file);
    const palette = await analyzePalette(ai, photo);
    const user = await User.findByIdAndUpdate(currentUserId(req), { $set: { palette } }, { returnDocument: 'after' });
    if (!user) throw notFound('Account not found.');
    res.json({ palette: user.palette });
  });

  router.delete('/palette', async (req, res) => {
    await User.updateOne({ _id: currentUserId(req) }, { $set: { palette: null } });
    res.status(204).end();
  });

  // POST /api/studio/try-on: multipart `photo` (the person) + data { garmentId }.
  router.post('/try-on', aiLimiter, imageUpload.single('photo'), async (req, res) => {
    const { garmentId } = z
      .object({ garmentId: z.string().refine((id) => mongoose.isValidObjectId(id), 'Choose a piece from your wardrobe.') })
      .parse(fieldsOf(req));
    const person = await checkImage(req.file);
    const garment = await Garment.findOne({ _id: garmentId, owner: currentUserId(req) });
    if (!garment) throw notFound('That piece is no longer in your wardrobe.');
    if (!garment.image) throw badRequest(`"${garment.name}" has no photo yet. Add one in your wardrobe first.`);

    const garmentPhoto = { buffer: await images.read(garment.image.key), mimeType: garment.image.mimeType };
    const result = await ai.generateImage({ prompt: tryOnPrompt(garment), images: [person, garmentPhoto] });
    // Sent straight back and not stored: it is a photo of the user.
    res.json({ image: `data:${result.mimeType};base64,${result.buffer.toString('base64')}` });
  });

  return router;
}
