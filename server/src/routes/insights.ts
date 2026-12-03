import { Router } from 'express';
import mongoose from 'mongoose';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { Garment } from '../models/Garment.js';
import { Outfit } from '../models/Outfit.js';

const DAY_MS = 86_400_000;
// A piece only counts as "never worn" once it has had a fair chance.
const NEVER_WORN_AFTER_DAYS = 30;

export function insightsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  /** Wardrobe statistics, computed in the database with one aggregation. */
  router.get('/', async (req, res) => {
    const owner = new mongoose.Types.ObjectId(currentUserId(req));
    const staleBefore = new Date(Date.now() - NEVER_WORN_AFTER_DAYS * DAY_MS);
    const pieceFields = { _id: 0, id: { $toString: '$_id' }, name: 1, category: 1, wearCount: 1, price: 1, hasImage: { $ne: ['$image', null] } };

    const [stats] = await Garment.aggregate<{
      totals: Array<{ pieces: number; worn: number; wears: number; value: number }>;
      byCategory: Array<{ category: string; count: number; wears: number }>;
      colors: Array<{ color: string; count: number }>;
      mostWorn: unknown[];
      neverWorn: unknown[];
      costPerWear: unknown[];
    }>([
      { $match: { owner } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                pieces: { $sum: 1 },
                worn: { $sum: { $cond: [{ $gt: ['$wearCount', 0] }, 1, 0] } },
                wears: { $sum: '$wearCount' },
                value: { $sum: { $ifNull: ['$price', 0] } },
              },
            },
          ],
          byCategory: [
            { $group: { _id: '$category', count: { $sum: 1 }, wears: { $sum: '$wearCount' } } },
            { $project: { _id: 0, category: '$_id', count: 1, wears: 1 } },
            { $sort: { count: -1 } },
          ],
          colors: [
            { $project: { color: { $arrayElemAt: ['$colors', 0] } } },
            { $match: { color: { $type: 'string' } } },
            { $group: { _id: '$color', count: { $sum: 1 } } },
            { $project: { _id: 0, color: '$_id', count: 1 } },
            { $sort: { count: -1 } },
            { $limit: 8 },
          ],
          mostWorn: [{ $match: { wearCount: { $gt: 0 } } }, { $sort: { wearCount: -1 } }, { $limit: 5 }, { $project: pieceFields }],
          neverWorn: [
            { $match: { wearCount: 0, createdAt: { $lt: staleBefore } } },
            { $sort: { createdAt: 1 } },
            { $limit: 8 },
            { $project: pieceFields },
          ],
          costPerWear: [
            { $match: { price: { $gt: 0 }, wearCount: { $gt: 0 } } },
            { $project: { ...pieceFields, perWear: { $round: [{ $divide: ['$price', '$wearCount'] }, 0] } } },
            { $sort: { perWear: -1 } },
            { $limit: 5 },
          ],
        },
      },
    ]);

    const totals = stats?.totals[0] ?? { pieces: 0, worn: 0, wears: 0, value: 0 };
    res.json({
      pieces: totals.pieces,
      worn: totals.worn,
      wears: totals.wears,
      value: totals.value,
      // Share of the wardrobe worn at least once.
      utilisation: totals.pieces ? Math.round((totals.worn / totals.pieces) * 100) : 0,
      outfits: await Outfit.countDocuments({ owner }),
      byCategory: stats?.byCategory ?? [],
      colors: stats?.colors ?? [],
      mostWorn: stats?.mostWorn ?? [],
      neverWorn: stats?.neverWorn ?? [],
      costPerWear: stats?.costPerWear ?? [],
    });
  });

  return router;
}
