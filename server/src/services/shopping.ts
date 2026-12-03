import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import type { Ai } from './ai.js';
import { STYLIST_VOICE, type WardrobePiece } from './stylist.js';

export interface ShoppingItem {
  name: string;
  category: string;
  priority: 1 | 2 | 3;
  quantity: number;
  unitBudget: number;
  reason: string;
  links: Array<{ store: string; url: string }>;
}

export interface ShoppingPlan {
  strategy: string;
  items: ShoppingItem[];
  total: number;
  budget: number;
}

const planSchema = z.object({
  strategy: z.string().max(300),
  items: z
    .array(
      z.object({
        name: z.string().max(60),
        category: z.string().max(30),
        priority: z.number().int().min(1).max(3).describe('1 = essential, 3 = nice to have'),
        quantity: z.number().int().min(1).max(5),
        unitBudget: z.number().min(1).describe('Rupees per piece at Indian high-street prices'),
        reason: z.string().max(200).describe('Which gap in their wardrobe it fills'),
        searchQuery: z.string().max(60),
      }),
    )
    .max(10),
});

// Store search pages, so suggestions link to real listings without a paid product API.
const STORES = [
  { store: 'Myntra', url: (query: string) => `https://www.myntra.com/${encodeURIComponent(query.toLowerCase().replace(/\s+/g, '-'))}` },
  { store: 'AJIO', url: (query: string) => `https://www.ajio.com/search/?text=${encodeURIComponent(query)}` },
  { store: 'Amazon', url: (query: string) => `https://www.amazon.in/s?k=${encodeURIComponent(query)}` },
];

/**
 * Plans purchases that fill real gaps within a budget. The model proposes,
 * the server enforces: lowest-priority items are dropped until the total fits.
 */
export async function planShopping(
  ai: Ai,
  { budget, goal, pieces }: { budget: number; goal: string; pieces: WardrobePiece[] },
): Promise<ShoppingPlan> {
  const owned = pieces.slice(0, 150).map((piece) => ({ name: piece.name, category: piece.category, colors: piece.colors }));
  const result = await ai.generate({
    schema: planSchema,
    system: STYLIST_VOICE,
    temperature: 0.4,
    prompt: `Total budget: ₹${budget}. Goal: ${goal || 'make my wardrobe more versatile'}.
Suggest the most useful pieces they don't have yet, essentials first, with realistic Indian prices. The total of quantity × unitBudget must not exceed ₹${budget}.
Current wardrobe (${owned.length} pieces): ${JSON.stringify(owned)}`,
  });

  let items: ShoppingItem[] = result.items
    .map((item) => ({
      name: item.name.trim(),
      category: item.category.trim(),
      priority: item.priority as 1 | 2 | 3,
      quantity: item.quantity,
      unitBudget: Math.round(item.unitBudget),
      reason: item.reason.trim(),
      links: STORES.map((store) => ({ store: store.store, url: store.url(item.searchQuery.trim() || item.name) })),
    }))
    .sort((a, b) => a.priority - b.priority);

  const totalOf = (list: ShoppingItem[]) => list.reduce((sum, item) => sum + item.quantity * item.unitBudget, 0);
  while (items.length && totalOf(items) > budget) items = items.slice(0, -1);
  if (!items.length) throw new HttpError(422, 'Nothing useful fits that budget. Try a higher budget.');

  return { strategy: result.strategy.trim(), items, total: totalOf(items), budget };
}
