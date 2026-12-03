import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { createApp } from '../src/app.js';
import { type Ai, createAi, type ModelClient } from '../src/services/ai.js';
import { DiskImageStore } from '../src/services/image-store.js';
import type { Weather, WeatherService } from '../src/services/weather.js';

/** A real 1×1 PNG. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** Starts an in-memory MongoDB for the test file and empties it between tests. */
export function useTestDatabase() {
  let mongo: MongoMemoryServer;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await mongoose.connection.syncIndexes();
  });
  afterEach(async () => {
    const collections = await mongoose.connection.db!.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });
}

/** A fake Gemini client that answers with the given values, one call at a time. */
export function fakeModel(...answers: Array<unknown | Error>): ModelClient & { calls: number } {
  const queue = [...answers];
  const client = {
    calls: 0,
    models: {
      generateContent: async () => {
        client.calls += 1;
        const next = queue.shift();
        if (next instanceof Error) throw next;
        return { text: typeof next === 'string' ? next : JSON.stringify(next) };
      },
    },
  };
  return client;
}

/** An error shaped like the Gemini SDK's ApiError. */
export const apiError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

export const fakeAi = (client: ModelClient): Ai => createAi({ model: 'test-model', client, retryDelayMs: 1 });

/** Builds the app with a temporary photo folder; call `cleanup` when done. */
export const SUNNY_PUNE: Weather = {
  city: 'Pune',
  country: 'India',
  temperatureC: 31,
  feelsLikeC: 33,
  humidity: 40,
  rainChance: 5,
  condition: 'Clear sky',
  season: 'summer',
};

/** Weather that never touches the network. */
export const fakeWeather = (value: Weather | null = SUNNY_PUNE): WeatherService => ({ forCity: async () => value });

/** Builds the app with a temporary photo folder and fake weather; call `cleanup` when done. */
export async function buildApp(ai: Ai = createAi({ model: 'test-model' }), weather: WeatherService = fakeWeather()) {
  const dir = await mkdtemp(path.join(tmpdir(), 'styloom-test-'));
  const images = new DiskImageStore(dir);
  return { app: createApp({ ai, images, weather }), images, dir, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

/** Registers a user and returns an agent that keeps the session cookie. */
export async function signedInAgent(app: Parameters<typeof request>[0], email = 'asha@example.com') {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name: 'Asha', email, password: 'correct-horse-1' }).expect(201);
  return agent;
}
