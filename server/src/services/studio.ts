import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { COLOR_SEASONS, UNDERTONES } from '../models/User.js';
import type { Ai, ImageInput } from './ai.js';
import { STYLIST_VOICE } from './stylist.js';

// ---------------------------------------------------------------------------
// Outfit feedback
// ---------------------------------------------------------------------------

const feedbackSchema = z.object({
  isOutfit: z.boolean().describe('False if the photo does not show a person wearing an outfit'),
  score: z.number().min(1).max(10).describe('Overall, honest: 9+ only for genuinely excellent styling'),
  headline: z.string().max(80).describe('One-line verdict'),
  ratings: z.object({
    fit: z.number().min(1).max(10),
    colour: z.number().min(1).max(10),
    occasion: z.number().min(1).max(10).describe('How well it suits the stated occasion'),
  }),
  strengths: z.array(z.string().max(120)).min(1).max(4),
  improvements: z.array(z.object({ area: z.string().max(30), suggestion: z.string().max(140) })).max(4),
});

export type Feedback = Omit<z.infer<typeof feedbackSchema>, 'isOutfit'>;

const roundScore = (value: number) => Math.round(Math.min(10, Math.max(1, value)) * 10) / 10;

export async function outfitFeedback(ai: Ai, photo: ImageInput, occasion: string): Promise<Feedback> {
  const { isOutfit, ...feedback } = await ai.generate({
    schema: feedbackSchema,
    system: `${STYLIST_VOICE}\nComment only on clothing, fit, colours and styling, never on the person's body or looks.`,
    images: [photo],
    temperature: 0.4,
    prompt: `Give honest, kind feedback on this outfit${occasion ? ` for: ${occasion}` : ''}. Only describe what is visible.`,
  });
  if (!isOutfit) throw new HttpError(422, "We couldn't see an outfit in that photo. Try a full-length photo of what you're wearing.");
  return {
    ...feedback,
    score: roundScore(feedback.score),
    ratings: {
      fit: roundScore(feedback.ratings.fit),
      colour: roundScore(feedback.ratings.colour),
      occasion: roundScore(feedback.ratings.occasion),
    },
  };
}

// ---------------------------------------------------------------------------
// Personal colour palette
// ---------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;
const swatch = z.object({ name: z.string().max(30), hex: z.string().describe('Hex colour like #1a2b3c') });

const paletteSchema = z.object({
  isUsable: z.boolean().describe('False if no face is clearly visible, or the light is too poor to judge'),
  problem: z.string().max(160).describe('If not usable: what would make the photo usable'),
  season: z.enum(COLOR_SEASONS),
  undertone: z.enum(UNDERTONES),
  confidence: z.enum(['low', 'medium', 'high']),
  summary: z.string().max(300),
  best: z.array(swatch).max(10),
  neutrals: z.array(swatch).max(5),
  avoid: z.array(swatch).max(5),
});

export type Palette = Omit<z.infer<typeof paletteSchema>, 'isUsable' | 'problem'>;

const cleanSwatches = (list: Array<z.infer<typeof swatch>>) =>
  list.filter((item) => HEX.test(item.hex)).map((item) => ({ name: item.name.trim(), hex: item.hex.toLowerCase() }));

export async function analyzePalette(ai: Ai, photo: ImageInput): Promise<Palette> {
  const result = await ai.generate({
    schema: paletteSchema,
    system: `${STYLIST_VOICE}\nYou are a personal colour consultant. Skin tone and undertone are styling estimates from a photo, not facts about the person.`,
    images: [photo],
    temperature: 0.3,
    prompt: `Estimate this person's colour season and undertone from their face, then build a clothing palette: 8-10 best colours, 3-5 neutrals and 3-5 colours to avoid near the face.
If the lighting is coloured or the face is hard to see, say so and lower the confidence.`,
  });
  if (!result.isUsable) {
    throw new HttpError(422, result.problem.trim() || 'Use a clear, front-facing photo in natural daylight.');
  }
  const palette = {
    season: result.season,
    undertone: result.undertone,
    confidence: result.confidence,
    summary: result.summary.trim(),
    best: cleanSwatches(result.best),
    neutrals: cleanSwatches(result.neutrals),
    avoid: cleanSwatches(result.avoid),
  };
  if (palette.best.length < 4) throw new HttpError(502, "The colour analysis came back incomplete. Please try again.");
  return palette;
}

// ---------------------------------------------------------------------------
// Virtual try-on
// ---------------------------------------------------------------------------

export function tryOnPrompt(garment: { name: string; category: string; colors: string[] }): string {
  return `Image 1 is a person. Image 2 is a clothing item: ${garment.name} (${garment.category}${garment.colors.length ? `, ${garment.colors.join(' and ')}` : ''}).
Create a photorealistic photo of the same person wearing this item in place of what they wear on that part of the body.
Keep their face, identity, hair, skin tone, body shape, pose, background and lighting exactly the same. Fit the garment naturally.`;
}
