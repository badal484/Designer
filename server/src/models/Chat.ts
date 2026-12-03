import { model, Schema } from 'mongoose';
import { jsonWithout } from './to-json.js';

const conversationSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
  },
  { timestamps: true, toJSON: jsonWithout('owner') },
);
conversationSchema.index({ owner: 1, updatedAt: -1 });

/**
 * Messages live in their own collection rather than inside the conversation
 * document, so a long chat never runs into MongoDB's 16 MB document limit.
 */
const messageSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 8000 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: jsonWithout('owner', 'conversation') },
);
messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index({ owner: 1 });

export const Conversation = model('Conversation', conversationSchema);
export const Message = model('Message', messageSchema);
