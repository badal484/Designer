import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { clientOrigins, env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { authRouter } from './routes/auth.js';
import { wardrobeRouter } from './routes/wardrobe.js';
import { type Ai, createAi } from './services/ai.js';
import { DiskImageStore, type ImageStore } from './services/image-store.js';

export interface AppDependencies {
  ai?: Ai;
  images?: ImageStore;
}

/** Builds the Express app. Dependencies can be swapped, which is how the tests run without Gemini. */
export function createApp({
  ai = createAi({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }),
  images = new DiskImageStore(env.UPLOAD_DIR),
}: AppDependencies = {}) {
  const app = express();

  // Hosts such as Render or Railway put one proxy in front; trust it so rate
  // limits see each visitor's real IP.
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: clientOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const database = mongoose.connection.readyState === 1 ? 'up' : 'down';
    res.status(database === 'up' ? 200 : 503).json({ status: database === 'up' ? 'ok' : 'degraded', database, ai: ai.enabled });
  });

  app.use('/api/auth', authRouter());
  app.use('/api/wardrobe', wardrobeRouter({ ai, images }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
