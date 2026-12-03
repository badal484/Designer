import { type InferSchemaType, model, Schema } from 'mongoose';
import { jsonWithout } from './to-json.js';

/**
 * One planned outfit per user per day. `date` is the user's local calendar
 * date (YYYY-MM-DD), so plans never shift with time zones.
 */
const outfitPlanSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    outfit: { type: Schema.Types.ObjectId, ref: 'Outfit', required: true },
    worn: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: jsonWithout('owner') },
);

outfitPlanSchema.index({ owner: 1, date: 1 }, { unique: true });

export type OutfitPlanDoc = InferSchemaType<typeof outfitPlanSchema>;
export const OutfitPlan = model('OutfitPlan', outfitPlanSchema);
