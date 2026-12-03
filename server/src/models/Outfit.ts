import { type InferSchemaType, model, Schema } from 'mongoose';
import { jsonWithout } from './to-json.js';

/** A saved combination of the owner's own garments. */
const outfitSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    items: [{ type: Schema.Types.ObjectId, ref: 'Garment', required: true }],
    occasion: { type: String, trim: true, maxlength: 40, default: '' },
    // Why the pieces work together (from the AI, or the user's own note).
    reason: { type: String, trim: true, maxlength: 400, default: '' },
    favorite: { type: Boolean, default: false },
    source: { type: String, enum: ['ai', 'manual'], default: 'manual' },
  },
  { timestamps: true, toJSON: jsonWithout('owner') },
);

outfitSchema.index({ owner: 1, favorite: -1, createdAt: -1 });

export type OutfitDoc = InferSchemaType<typeof outfitSchema>;
export const Outfit = model('Outfit', outfitSchema);
