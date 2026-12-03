import { type InferSchemaType, model, Schema } from 'mongoose';
import { jsonWithout } from './to-json.js';

export const COLOR_SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export const UNDERTONES = ['warm', 'cool', 'neutral', 'olive'] as const;

const swatchSchema = new Schema(
  { name: { type: String, required: true }, hex: { type: String, required: true } },
  { _id: false },
);

// Only the result is kept; the photo used to make it is never stored.
const paletteSchema = new Schema(
  {
    season: { type: String, enum: COLOR_SEASONS, required: true },
    undertone: { type: String, enum: UNDERTONES, required: true },
    summary: { type: String, default: '' },
    best: { type: [swatchSchema], default: [] },
    neutrals: { type: [swatchSchema], default: [] },
    avoid: { type: [swatchSchema], default: [] },
    confidence: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    googleId: { type: String, unique: true, sparse: true },
    // Never returned by queries unless explicitly selected with +passwordHash.
    passwordHash: { type: String, required: false, select: false },
    // Used for weather-aware suggestions.
    city: { type: String, trim: true, maxlength: 60, default: '' },
    palette: { type: paletteSchema, default: null },
  },
  { timestamps: true, toJSON: jsonWithout('passwordHash') },
);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
