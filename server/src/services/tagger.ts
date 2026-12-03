import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { CATEGORIES, FORMALITY, SEASONS } from '../models/wardrobe.js';
import type { Ai, ImageInput } from './ai.js';

const tagSchema = z.object({
  isClothing: z.boolean().describe('False if the photo does not show a garment, shoe or fashion accessory'),
  name: z.string().max(80).describe('Short catalogue name, e.g. "Olive cotton kurta"'),
  category: z.enum(CATEGORIES),
  colors: z.array(z.string()).max(3).describe('Main colour first, in plain words, e.g. "navy", "off-white"'),
  pattern: z.string().max(40).describe('e.g. solid, striped, checked, floral, printed'),
  seasons: z.array(z.enum(SEASONS)),
  occasions: z.array(z.string()).max(4).describe('e.g. college, office, party, festive, travel'),
  formality: z.number().int().min(FORMALITY.min).max(FORMALITY.max).describe('1 loungewear … 5 wedding / black tie'),
});

export type GarmentTags = Omit<z.infer<typeof tagSchema>, 'isClothing'>;

const SYSTEM = `You catalogue clothes for a wardrobe app used mostly in India.
Describe only what you can see. Use simple, everyday colour names.
Kurtas, sarees, salwar sets, lehengas and sherwanis are "ethnic".
Jackets, blazers, hoodies and coats are "outerwear". Bags, belts, watches, jewellery and caps are "accessory".`;

/** Suggests tags for one clothing photo. The user reviews them before anything is saved. */
export async function tagGarment(ai: Ai, image: ImageInput): Promise<GarmentTags> {
  const { isClothing, ...tags } = await ai.generate({
    schema: tagSchema,
    system: SYSTEM,
    prompt: 'Tag the single main clothing item in this photo.',
    images: [image],
    temperature: 0.2,
  });
  if (!isClothing) {
    throw new HttpError(422, "That photo doesn't look like a clothing item. Try a clear photo of one piece.");
  }
  return {
    ...tags,
    name: tags.name.trim(),
    colors: tags.colors.map((color) => color.trim().toLowerCase()).filter(Boolean),
    occasions: tags.occasions.map((occasion) => occasion.trim().toLowerCase()).filter(Boolean),
  };
}
