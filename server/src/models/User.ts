import { type InferSchemaType, model, Schema } from 'mongoose';
import { jsonWithout } from './to-json.js';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Never returned by queries unless explicitly selected with +passwordHash.
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true, toJSON: jsonWithout('passwordHash') },
);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
