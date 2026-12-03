import { type InferSchemaType, model, Schema } from 'mongoose';
import { jsonWithout } from './to-json.js';
import { CATEGORIES, FORMALITY, SEASONS } from './wardrobe.js';

const garmentSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, required: true },
    colors: { type: [String], default: [] },
    pattern: { type: String, trim: true, maxlength: 40, default: '' },
    seasons: { type: [String], enum: SEASONS, default: [] },
    occasions: { type: [String], default: [] },
    formality: { type: Number, min: FORMALITY.min, max: FORMALITY.max, default: 3 },
    brand: { type: String, trim: true, maxlength: 60, default: '' },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    price: { type: Number, min: 0, default: null },
    // Where the photo is stored. Internal: clients get `imageUrl` instead.
    image: {
      type: new Schema({ key: { type: String, required: true }, mimeType: { type: String, required: true } }, { _id: false }),
      default: null,
    },
    // True when the tags came from the AI and the user saved them unchanged.
    aiTagged: { type: Boolean, default: false },
    wearCount: { type: Number, min: 0, default: 0 },
    lastWornAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: jsonWithout('image', 'owner') },
);

garmentSchema.index({ owner: 1, createdAt: -1 });
garmentSchema.index({ owner: 1, category: 1 });

// Photos are served by an owner-checked route, never from a public URL.
garmentSchema.virtual('imageUrl').get(function imageUrl(this: { _id: unknown; image?: { key: string } | null }) {
  return this.image ? `/api/wardrobe/${String(this._id)}/image` : null;
});

export type GarmentDoc = InferSchemaType<typeof garmentSchema>;
export const Garment = model('Garment', garmentSchema);
