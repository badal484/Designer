import { readdir } from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, buildApp, fakeAi, fakeModel, PNG, signedInAgent, useTestDatabase } from './helpers.js';

useTestDatabase();

let cleanups: Array<() => Promise<void>> = [];
afterEach(async () => {
  await Promise.all(cleanups.map((cleanup) => cleanup()));
  cleanups = [];
});

async function setup(...answers: unknown[]) {
  const model = fakeModel(...answers);
  const built = await buildApp(fakeAi(model));
  cleanups.push(built.cleanup);
  return { ...built, model };
}

const storedFiles = async (dir: string) =>
  (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));

const kurta = { name: 'Olive kurta', category: 'ethnic', colors: ['Olive'], occasions: ['Festive', 'festive'] };

describe('wardrobe items', () => {
  it('requires a session', async () => {
    const { app } = await setup();
    await request(app).get('/api/wardrobe').expect(401);
  });

  it('creates an item with a photo and serves the photo only to its owner', async () => {
    const { app, dir } = await setup();
    const asha = await signedInAgent(app, 'asha@example.com');

    const created = await asha
      .post('/api/wardrobe')
      .field('data', JSON.stringify(kurta))
      .attach('image', PNG, 'kurta.png')
      .expect(201);

    const item = created.body.item;
    expect(item).toMatchObject({ name: 'Olive kurta', category: 'ethnic', colors: ['olive'], occasions: ['festive'] });
    expect(item.imageUrl).toBe(`/api/wardrobe/${item.id}/image`);
    expect(item).not.toHaveProperty('image');
    expect(item).not.toHaveProperty('owner');
    expect(await storedFiles(dir)).toHaveLength(1);

    const photo = await asha.get(item.imageUrl).expect(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(photo.body as Buffer, PNG)).toBe(0);

    await request(app).get(item.imageUrl).expect(401);
    const ravi = await signedInAgent(app, 'ravi@example.com');
    await ravi.get(item.imageUrl).expect(404);
  });

  it('keeps users out of each other\'s wardrobes', async () => {
    const { app } = await setup();
    const asha = await signedInAgent(app, 'asha@example.com');
    const ravi = await signedInAgent(app, 'ravi@example.com');
    const { body } = await asha.post('/api/wardrobe').send(kurta).expect(201);

    expect((await ravi.get('/api/wardrobe').expect(200)).body.items).toEqual([]);
    await ravi.patch(`/api/wardrobe/${body.item.id}`).send({ name: 'Mine now' }).expect(404);
    await ravi.delete(`/api/wardrobe/${body.item.id}`).expect(404);
    expect((await asha.get('/api/wardrobe').expect(200)).body.items[0].name).toBe('Olive kurta');
  });

  it('rejects a file that only pretends to be an image', async () => {
    const { app, dir } = await setup();
    const asha = await signedInAgent(app);
    const res = await asha
      .post('/api/wardrobe')
      .field('data', JSON.stringify(kurta))
      .attach('image', Buffer.from('<script>alert(1)</script>'), { filename: 'evil.png', contentType: 'image/png' })
      .expect(400);
    expect(res.body.error).toMatch(/JPEG, PNG or WebP/);
    expect(await storedFiles(dir)).toHaveLength(0);
  });

  it('deletes the stored photo when a save fails validation', async () => {
    const { app, dir } = await setup();
    const asha = await signedInAgent(app);
    await asha
      .post('/api/wardrobe')
      .field('data', JSON.stringify({ name: 'No category' }))
      .attach('image', PNG, 'x.png')
      .expect(400);
    expect(await storedFiles(dir)).toHaveLength(0);
  });

  it('filters by category and searches name, colour and occasion', async () => {
    const { app } = await setup();
    const asha = await signedInAgent(app);
    await asha.post('/api/wardrobe').send(kurta).expect(201);
    await asha.post('/api/wardrobe').send({ name: 'White sneakers', category: 'footwear', colors: ['white'] }).expect(201);

    const names = async (query: string) =>
      (await asha.get(`/api/wardrobe${query}`).expect(200)).body.items.map((item: { name: string }) => item.name);
    expect(await names('?category=footwear')).toEqual(['White sneakers']);
    expect(await names('?q=olive')).toEqual(['Olive kurta']);
    expect(await names('?q=festive')).toEqual(['Olive kurta']);
    expect(await names('?q=(')).toEqual([]); // regex characters are escaped, not executed
  });

  it('updates fields, replaces the photo and removes the old file', async () => {
    const { app, dir } = await setup();
    const asha = await signedInAgent(app);
    const { body } = await asha.post('/api/wardrobe').field('data', JSON.stringify(kurta)).attach('image', PNG, 'a.png').expect(201);
    const [firstFile] = await storedFiles(dir);

    const updated = await asha
      .patch(`/api/wardrobe/${body.item.id}`)
      .field('data', JSON.stringify({ formality: 4 }))
      .attach('image', PNG, 'b.png')
      .expect(200);
    expect(updated.body.item).toMatchObject({ name: 'Olive kurta', formality: 4 });

    const files = await storedFiles(dir);
    expect(files).toHaveLength(1);
    expect(files[0]).not.toBe(firstFile);

    const removed = await asha.patch(`/api/wardrobe/${body.item.id}`).send({ removeImage: true }).expect(200);
    expect(removed.body.item.imageUrl).toBeNull();
  });

  it('deletes an item together with its photo', async () => {
    const { app, dir } = await setup();
    const asha = await signedInAgent(app);
    const { body } = await asha.post('/api/wardrobe').field('data', JSON.stringify(kurta)).attach('image', PNG, 'a.png').expect(201);
    await asha.delete(`/api/wardrobe/${body.item.id}`).expect(204);
    await asha.get(`/api/wardrobe/${body.item.id}/image`).expect(404);
    // The photo is removed in the background; give it a moment.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await storedFiles(dir)).toHaveLength(0);
  });

  it('answers 404 for a malformed id instead of crashing', async () => {
    const { app } = await setup();
    const asha = await signedInAgent(app);
    await asha.delete('/api/wardrobe/not-an-id').expect(404);
  });
});

describe('AI tagging', () => {
  const tags = {
    isClothing: true,
    name: ' Olive cotton kurta ',
    category: 'ethnic',
    colors: ['Olive', 'Gold'],
    pattern: 'solid',
    seasons: ['summer', 'monsoon'],
    occasions: ['Festive'],
    formality: 3,
  };

  it('returns cleaned-up suggestions and saves nothing', async () => {
    const { app, model, dir } = await setup(tags);
    const asha = await signedInAgent(app);
    const res = await asha.post('/api/wardrobe/tag').attach('image', PNG, 'kurta.png').expect(200);
    expect(res.body.tags).toEqual({
      name: 'Olive cotton kurta',
      category: 'ethnic',
      colors: ['olive', 'gold'],
      pattern: 'solid',
      seasons: ['summer', 'monsoon'],
      occasions: ['festive'],
      formality: 3,
    });
    expect(model.calls).toBe(1);
    expect(await storedFiles(dir)).toHaveLength(0);
    expect((await asha.get('/api/wardrobe').expect(200)).body.items).toEqual([]);
  });

  it('says so when the photo is not clothing', async () => {
    const { app } = await setup({ ...tags, isClothing: false });
    const asha = await signedInAgent(app);
    const res = await asha.post('/api/wardrobe/tag').attach('image', PNG, 'cat.png').expect(422);
    expect(res.body.error).toMatch(/doesn't look like a clothing item/);
  });

  it('retries when Gemini is overloaded, then succeeds', async () => {
    const { app, model } = await setup(apiError(503), apiError(503), tags);
    const asha = await signedInAgent(app);
    await asha.post('/api/wardrobe/tag').attach('image', PNG, 'kurta.png').expect(200);
    expect(model.calls).toBe(3);
  });

  it('gives up after three overloaded answers with a friendly 503', async () => {
    const { app, model } = await setup(apiError(503), apiError(503), apiError(503), tags);
    const asha = await signedInAgent(app);
    const res = await asha.post('/api/wardrobe/tag').attach('image', PNG, 'kurta.png').expect(503);
    expect(res.body.error).toMatch(/unavailable/);
    expect(model.calls).toBe(3);
  });

  it('does not retry a request Gemini rejects as invalid', async () => {
    const { app, model } = await setup(apiError(400), tags);
    const asha = await signedInAgent(app);
    await asha.post('/api/wardrobe/tag').attach('image', PNG, 'kurta.png').expect(422);
    expect(model.calls).toBe(1);
  });

  it('rejects an answer that does not match the schema', async () => {
    const { app } = await setup({ ...tags, category: 'spaceship', formality: 11 });
    const asha = await signedInAgent(app);
    const res = await asha.post('/api/wardrobe/tag').attach('image', PNG, 'kurta.png').expect(502);
    expect(res.body.error).toMatch(/unexpected answer/);
  });

  it('reports 503 when no Gemini key is configured', async () => {
    const built = await buildApp();
    cleanups.push(built.cleanup);
    const asha = await signedInAgent(built.app);
    const res = await asha.post('/api/wardrobe/tag').attach('image', PNG, 'kurta.png').expect(503);
    expect(res.body.error).toMatch(/not set up/);
  });
});
