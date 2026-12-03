import { type Request, Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { notFound } from '../lib/http-error.js';
import { currentUserId, requireAuth } from '../middleware/auth.js';
import { createAiLimiter } from '../middleware/rate-limit.js';
import { Conversation, Message } from '../models/Chat.js';
import { User } from '../models/User.js';
import type { Ai } from '../services/ai.js';
import { chatSystemPrompt } from '../services/stylist.js';
import { loadPieces } from '../services/wardrobe-data.js';
import type { WeatherService } from '../services/weather.js';

// Enough context for a natural conversation without unbounded prompt cost.
const HISTORY_TURNS = 20;
const WARDROBE_IN_PROMPT = 80;

const sendSchema = z.object({
  message: z.string().trim().min(1, 'Type a message.').max(1000),
  conversationId: z.string().refine((id) => mongoose.isValidObjectId(id)).optional(),
});

function conversationId(req: Request): string {
  const id = req.params.id;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) throw notFound('Conversation not found.');
  return id;
}

export function chatRouter({ ai, weather }: { ai: Ai; weather: WeatherService }): Router {
  const router = Router();
  router.use(requireAuth);
  const aiLimiter = createAiLimiter();

  router.get('/', async (req, res) => {
    const conversations = await Conversation.find({ owner: currentUserId(req) }).sort({ updatedAt: -1 }).limit(50);
    res.json({ conversations });
  });

  router.get('/:id', async (req, res) => {
    const ownerId = currentUserId(req);
    const conversation = await Conversation.findOne({ _id: conversationId(req), owner: ownerId });
    if (!conversation) throw notFound('Conversation not found.');
    const messages = await Message.find({ conversation: conversation._id, owner: ownerId }).sort({ createdAt: 1 }).limit(500);
    res.json({ conversation, messages });
  });

  router.post('/', aiLimiter, async (req, res) => {
    const input = sendSchema.parse(req.body);
    const ownerId = currentUserId(req);

    const existing = input.conversationId ? await Conversation.findOne({ _id: input.conversationId, owner: ownerId }) : null;
    if (input.conversationId && !existing) throw notFound('Conversation not found.');

    const [history, pieces, user] = await Promise.all([
      existing
        ? Message.find({ conversation: existing._id }).sort({ createdAt: -1 }).limit(HISTORY_TURNS).lean()
        : Promise.resolve([]),
      loadPieces(ownerId),
      User.findById(ownerId).select('name city palette'),
    ]);
    const forecast = user?.city ? await weather.forCity(user.city) : null;

    const reply = await ai.chat({
      system: chatSystemPrompt({
        name: user?.name ?? 'there',
        pieces: pieces.slice(0, WARDROBE_IN_PROMPT),
        weather: forecast,
        palette: user?.palette ?? null,
      }),
      history: history.reverse().map((message) => ({ role: message.role as 'user' | 'assistant', content: message.content })),
      message: input.message,
    });

    // Saved only after the AI answers, so a failure leaves no half-finished exchange.
    const conversation = existing ?? (await Conversation.create({ owner: ownerId, title: input.message.slice(0, 60) }));
    const [question, answer] = await Message.insertMany([
      { conversation: conversation._id, owner: ownerId, role: 'user', content: input.message },
      { conversation: conversation._id, owner: ownerId, role: 'assistant', content: reply.slice(0, 8000) },
    ]);
    // Keeps recently used conversations at the top of the list.
    await Conversation.updateOne({ _id: conversation._id }, { $currentDate: { updatedAt: true } });

    res.json({ conversation, messages: [question, answer] });
  });

  router.delete('/:id', async (req, res) => {
    const ownerId = currentUserId(req);
    const conversation = await Conversation.findOneAndDelete({ _id: conversationId(req), owner: ownerId });
    if (!conversation) throw notFound('Conversation not found.');
    await Message.deleteMany({ conversation: conversation._id, owner: ownerId });
    res.status(204).end();
  });

  return router;
}
