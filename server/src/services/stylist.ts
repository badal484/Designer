import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import type { Category } from '../models/wardrobe.js';
import type { Ai } from './ai.js';
import { canMakeOutfit, checkOutfit, outfitKey } from './outfit-rules.js';
import type { Weather } from './weather.js';

export interface WardrobePiece {
  id: string;
  name: string;
  category: Category;
  colors: string[];
  pattern: string;
  seasons: string[];
  occasions: string[];
  formality: number;
  wearCount: number;
}

export interface SuggestedOutfit {
  title: string;
  itemIds: string[];
  reason: string;
  tip: string;
}

export const STYLIST_VOICE = `You are Styloom's stylist: warm, direct and practical, like a friend with great taste.
Most users live in India; prices are in rupees (₹). Respect Indian occasions (college, office, festivals, weddings) and climate.
Never invent clothes the user owns. Suggest buying something only when it is clearly missing.`;

// Prompts stay small and predictable even for very large wardrobes.
const MAX_PIECES_IN_PROMPT = 150;

const compact = (piece: WardrobePiece) => ({
  id: piece.id,
  name: piece.name,
  category: piece.category,
  colors: piece.colors,
  pattern: piece.pattern || undefined,
  formality: piece.formality,
  seasons: piece.seasons.length ? piece.seasons : undefined,
  occasions: piece.occasions.length ? piece.occasions : undefined,
});

/**
 * Picks which pieces to show the model: ones suited to today's season first,
 * then the least-worn, so suggestions also rotate rarely-worn clothes in.
 */
export function selectForPrompt(pieces: WardrobePiece[], season?: string): WardrobePiece[] {
  const suits = (piece: WardrobePiece) => !season || piece.seasons.length === 0 || piece.seasons.includes(season) || piece.seasons.includes('all-season');
  return [...pieces]
    .sort((a, b) => Number(suits(b)) - Number(suits(a)) || a.wearCount - b.wearCount)
    .slice(0, MAX_PIECES_IN_PROMPT);
}

export async function generateOutfits(
  ai: Ai,
  { pieces, occasion, weather, notes, avoid = [], count = 3 }: {
    pieces: WardrobePiece[];
    occasion: string;
    weather: Weather | null;
    notes?: string;
    /** Combinations already shown, as lists of garment ids. */
    avoid?: string[][];
    count?: number;
  },
): Promise<SuggestedOutfit[]> {
  if (!canMakeOutfit(pieces.map((piece) => piece.category))) {
    throw new HttpError(422, 'Add at least a top and a bottom, a dress, or an ethnic outfit so Styloom can build a complete look.');
  }
  const candidates = selectForPrompt(pieces, weather?.season);
  const byId = new Map(candidates.map((piece) => [piece.id, piece]));
  const ids = [...byId.keys()];

  const schema = z.object({
    outfits: z
      .array(
        z.object({
          title: z.string().max(60).describe('A short, catchy outfit name'),
          itemIds: z.array(z.enum(ids as [string, ...string[]])).min(1).max(7),
          reason: z.string().max(300).describe('One or two sentences on why it works for the occasion and weather'),
          tip: z.string().max(160).describe('One practical styling tip'),
        }),
      )
      .max(count + 2),
  });

  const weatherLine = weather
    ? `Weather in ${weather.city}: ${weather.condition}, ${weather.temperatureC}°C (feels ${weather.feelsLikeC}°C), ${weather.rainChance}% chance of rain.`
    : 'Weather: unknown.';

  const result = await ai.generate({
    schema,
    system: STYLIST_VOICE,
    temperature: 0.9,
    prompt: `Create ${count} different outfits for: ${occasion}.
${weatherLine}
${notes ? `The user adds: "${notes}"` : ''}
Rules: use only the item ids listed. Each outfit needs one top and one bottom, OR one dress, OR one ethnic piece (optionally with one bottom).
Add shoes when the wardrobe has any. At most one outer layer, one pair of shoes and three accessories. Never repeat a combination.
${avoid.length ? `Already suggested (do not repeat): ${JSON.stringify(avoid)}` : ''}

Wardrobe: ${JSON.stringify(candidates.map(compact))}`,
  });

  // The schema keeps ids valid; the outfit rules are checked here.
  const seen = new Set(avoid.map(outfitKey));
  const outfits: SuggestedOutfit[] = [];
  for (const outfit of result.outfits) {
    const itemIds = [...new Set(outfit.itemIds)];
    const verdict = checkOutfit(itemIds.map((id) => ({ id, category: byId.get(id)!.category })));
    const key = outfitKey(itemIds);
    if (!verdict.ok || seen.has(key)) continue;
    seen.add(key);
    outfits.push({ title: outfit.title.trim(), itemIds, reason: outfit.reason.trim(), tip: outfit.tip.trim() });
    if (outfits.length === count) break;
  }
  if (!outfits.length) {
    throw new HttpError(502, "The stylist couldn't put together a new outfit this time. Try again or add more pieces.");
  }
  return outfits;
}

/** The chat stylist's instructions, with what it needs to know about the user. */
export function chatSystemPrompt({ name, pieces, weather, palette }: {
  name: string;
  pieces: WardrobePiece[];
  weather: Weather | null;
  palette: { season: string; undertone: string; best: Array<{ name: string }> } | null;
}): string {
  const wardrobe = pieces.length
    ? pieces.map((piece) => `- ${piece.name} (${piece.category}${piece.colors.length ? `, ${piece.colors.join('/')}` : ''})`).join('\n')
    : 'Their wardrobe is empty so far.';
  return `${STYLIST_VOICE}
You are chatting with ${name} in the Styloom app. Keep answers short: a sentence or two, then a few bullets if you list an outfit.
When suggesting what to wear, use their pieces below and write each item's name in **bold** exactly as listed.
${weather ? `Current weather in ${weather.city}: ${weather.condition}, ${weather.temperatureC}°C.` : ''}
${palette ? `Their colour analysis: ${palette.season}, ${palette.undertone} undertone; best colours include ${palette.best.slice(0, 6).map((c) => c.name).join(', ')}.` : ''}

Their wardrobe:
${wardrobe}`;
}
