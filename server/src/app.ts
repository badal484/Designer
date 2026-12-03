import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { clientOrigins, env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { rateLimit } from 'express-rate-limit';
import { authRouter } from './routes/auth.js';
import { chatRouter } from './routes/chat.js';
import { insightsRouter } from './routes/insights.js';
import { accountRouter, shoppingRouter, weatherRouter } from './routes/misc.js';
import { outfitsRouter } from './routes/outfits.js';
import { plannerRouter } from './routes/planner.js';
import { studioRouter } from './routes/studio.js';
import { wardrobeRouter } from './routes/wardrobe.js';
import { type Ai, createAi } from './services/ai.js';
import { DiskImageStore, GridFsImageStore, ImageKitImageStore, type ImageStore } from './services/image-store.js';
import { createWeatherService, type WeatherService } from './services/weather.js';

export interface AppDependencies {
  ai?: Ai;
  images?: ImageStore;
  weather?: WeatherService;
}

function defaultImageStore(): ImageStore {
  if (
    env.IMAGE_STORE === 'imagekit' ||
    (env.IMAGEKIT_PUBLIC_KEY && env.IMAGEKIT_PRIVATE_KEY && env.IMAGEKIT_URL_ENDPOINT && env.IMAGE_STORE !== 'disk')
  ) {
    return new ImageKitImageStore({
      publicKey: env.IMAGEKIT_PUBLIC_KEY,
      privateKey: env.IMAGEKIT_PRIVATE_KEY,
      urlEndpoint: env.IMAGEKIT_URL_ENDPOINT,
    });
  }
  return env.IMAGE_STORE === 'disk' ? new DiskImageStore(env.UPLOAD_DIR) : new GridFsImageStore();
}

/** Builds the Express app. Dependencies can be swapped, which is how the tests run without Gemini. */
export function createApp({
  ai = createAi({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL, imageModel: env.GEMINI_IMAGE_MODEL }),
  images = defaultImageStore(),
  weather = createWeatherService(),
}: AppDependencies = {}) {
  const app = express();

  // Hosts such as Vercel or Render put one proxy in front; trust it so rate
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

  // A broad ceiling for every API call; AI and sign-in routes have tighter ones.
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }));

  app.use('/api/auth', authRouter());
  app.use('/api/account', accountRouter({ images }));
  app.use('/api/wardrobe', wardrobeRouter({ ai, images }));
  app.use('/api/outfits', outfitsRouter({ ai, weather }));
  app.use('/api/planner', plannerRouter());
  app.use('/api/insights', insightsRouter());
  app.use('/api/chat', chatRouter({ ai, weather }));
  app.use('/api/studio', studioRouter({ ai, images }));
  app.use('/api/shopping', shoppingRouter({ ai }));
  app.use('/api/weather', weatherRouter({ weather }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
