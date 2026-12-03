import { Garment } from '../models/Garment.js';
import type { Category } from '../models/wardrobe.js';
import type { WardrobePiece } from './stylist.js';

/** The owner's wardrobe in the compact shape the AI services use. */
export async function loadPieces(ownerId: string): Promise<WardrobePiece[]> {
  const garments = await Garment.find({ owner: ownerId })
    .select('name category colors pattern seasons occasions formality wearCount')
    .sort({ createdAt: -1 })
    .limit(1000)
    .lean();
  return garments.map((garment) => ({
    id: String(garment._id),
    name: garment.name,
    category: garment.category as Category,
    colors: garment.colors ?? [],
    pattern: garment.pattern ?? '',
    seasons: garment.seasons ?? [],
    occasions: garment.occasions ?? [],
    formality: garment.formality ?? 3,
    wearCount: garment.wearCount ?? 0,
  }));
}
