import type { Category } from '../models/wardrobe.js';

export interface OutfitPiece {
  id: string;
  category: Category;
}

export const MAX_ACCESSORIES = 3;

/**
 * Whether a set of garments makes a complete, wearable outfit:
 * a base (one dress, one ethnic piece with an optional bottom, or one top
 * and one bottom), plus at most one layer, one pair of shoes and three
 * accessories. Returns a reason when it doesn't.
 */
export function checkOutfit(pieces: OutfitPiece[]): { ok: true } | { ok: false; reason: string } {
  if (new Set(pieces.map((piece) => piece.id)).size !== pieces.length) return { ok: false, reason: 'A piece is used twice.' };
  const count = (category: Category) => pieces.filter((piece) => piece.category === category).length;
  const [tops, bottoms, dresses, ethnic] = [count('top'), count('bottom'), count('dress'), count('ethnic')];

  const hasBase =
    (dresses === 1 && tops + bottoms + ethnic === 0) ||
    (ethnic === 1 && dresses + tops === 0 && bottoms <= 1) ||
    (tops === 1 && bottoms === 1 && dresses + ethnic === 0);
  if (!hasBase) return { ok: false, reason: 'An outfit needs a top and a bottom, a dress, or an ethnic outfit.' };
  if (count('outerwear') > 1) return { ok: false, reason: 'Only one outer layer at a time.' };
  if (count('footwear') > 1) return { ok: false, reason: 'Only one pair of shoes at a time.' };
  if (count('accessory') > MAX_ACCESSORIES) return { ok: false, reason: `At most ${MAX_ACCESSORIES} accessories.` };
  return { ok: true };
}

/** Whether any complete outfit can be made from this wardrobe at all. */
export function canMakeOutfit(categories: Category[]): boolean {
  const has = new Set(categories);
  return has.has('dress') || has.has('ethnic') || (has.has('top') && has.has('bottom'));
}

/** Order-independent identity of an outfit, for spotting duplicates. */
export const outfitKey = (ids: string[]) => [...ids].sort().join('|');
