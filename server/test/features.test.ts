import mongoose from 'mongoose';
import type request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { Conversation, Message } from '../src/models/Chat.js';
import { Garment } from '../src/models/Garment.js';
import { Outfit } from '../src/models/Outfit.js';
import { OutfitPlan } from '../src/models/OutfitPlan.js';
import { User } from '../src/models/User.js';
import { GridFsImageStore } from '../src/services/image-store.js';
import { buildApp, fakeAi, fakeModel, PNG, signedInAgent, useTestDatabase } from './helpers.js';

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
  const agent = await signedInAgent(built.app);
  return { ...built, agent, model };
}

type Agent = ReturnType<typeof request.agent>;

async function addPiece(agent: Agent, name: string, category: string, extra: Record<string, unknown> = {}) {
  const { body } = await agent.post('/api/wardrobe').send({ name, category, colors: ['white'], ...extra }).expect(201);
  return body.item.id as string;
}

async function basics(agent: Agent) {
  return {
    shirt: await addPiece(agent, 'White shirt', 'top', { price: 1200 }),
    jeans: await addPiece(agent, 'Blue jeans', 'bottom', { price: 2000 }),
    shoes: await addPiece(agent, 'Sneakers', 'footwear'),
    dress: await addPiece(agent, 'Red dress', 'dress'),
  };
}

describe('outfits', () => {
  it('generates only valid, new outfits from the user’s own pieces', async () => {
    const { agent, model } = await setup();
    const ids = await basics(agent);
    // The model suggests one valid outfit, one invalid (two bases) and a repeat.
    const answer = {
      outfits: [
        { title: 'Easy Friday', itemIds: [ids.shirt, ids.jeans, ids.shoes], reason: 'Cool and simple.', tip: 'Roll the sleeves.' },
        { title: 'Too much', itemIds: [ids.shirt, ids.dress], reason: 'x', tip: 'x' },
        { title: 'Again', itemIds: [ids.shoes, ids.jeans, ids.shirt], reason: 'x', tip: 'x' },
      ],
    };
    model.models.generateContent = async () => ({ text: JSON.stringify(answer) });

    const { body } = await agent.post('/api/outfits/generate').send({ occasion: 'College', city: 'Pune' }).expect(200);
    expect(body.outfits).toHaveLength(1);
    expect(body.outfits[0].title).toBe('Easy Friday');
    expect(body.weather.city).toBe('Pune');
    expect(body.items).toHaveLength(3);
  });

  it('explains when the wardrobe cannot make an outfit yet', async () => {
    const { agent } = await setup();
    await addPiece(agent, 'Sneakers', 'footwear');
    const res = await agent.post('/api/outfits/generate').send({}).expect(422);
    expect(res.body.error).toMatch(/top and a bottom/);
  });

  it('saves outfits, refusing incomplete ones and other people’s pieces', async () => {
    const { app, agent } = await setup();
    const ids = await basics(agent);
    await agent.post('/api/outfits').send({ title: 'Half', itemIds: [ids.shirt] }).expect(400);

    const ravi = await signedInAgent(app, 'ravi@example.com');
    await ravi.post('/api/outfits').send({ title: 'Stolen', itemIds: [ids.shirt, ids.jeans] }).expect(400);

    const { body } = await agent.post('/api/outfits').send({ title: 'Classic', itemIds: [ids.shirt, ids.jeans] }).expect(201);
    expect(body.outfit.items.map((item: { name: string }) => item.name).sort()).toEqual(['Blue jeans', 'White shirt']);
    await agent.patch(`/api/outfits/${body.outfit.id}`).send({ favorite: true }).expect(200);
    expect((await agent.get('/api/outfits').expect(200)).body.outfits[0].favorite).toBe(true);
    expect((await ravi.get('/api/outfits').expect(200)).body.outfits).toEqual([]);
  });

  it('removes a deleted piece from outfits, and outfits left empty', async () => {
    const { agent } = await setup();
    const ids = await basics(agent);
    const classic = (await agent.post('/api/outfits').send({ title: 'Classic', itemIds: [ids.shirt, ids.jeans] }).expect(201)).body.outfit;
    const solo = (await agent.post('/api/outfits').send({ title: 'Solo', itemIds: [ids.dress] }).expect(201)).body.outfit;
    await agent.put('/api/planner/2026-12-10').send({ outfitId: solo.id }).expect(200);

    await agent.delete(`/api/wardrobe/${ids.shirt}`).expect(204);
    await agent.delete(`/api/wardrobe/${ids.dress}`).expect(204);

    expect((await Outfit.findById(classic.id))?.items).toHaveLength(1);
    expect(await Outfit.findById(solo.id)).toBeNull();
    expect(await OutfitPlan.countDocuments()).toBe(0);
  });
});

describe('planner', () => {
  async function planned() {
    const ctx = await setup();
    const ids = await basics(ctx.agent);
    const { body } = await ctx.agent.post('/api/outfits').send({ title: 'Classic', itemIds: [ids.shirt, ids.jeans] }).expect(201);
    await ctx.agent.put('/api/planner/2026-11-30').send({ outfitId: body.outfit.id }).expect(200);
    return { ...ctx, ids, outfitId: body.outfit.id as string };
  }

  it('counts a wear once, even when "worn" is sent twice at the same moment', async () => {
    const { agent, ids } = await planned();
    await Promise.all([
      agent.post('/api/planner/2026-11-30/worn').send({ worn: true }).expect(200),
      agent.post('/api/planner/2026-11-30/worn').send({ worn: true }).expect(200),
    ]);
    expect((await Garment.findById(ids.shirt))?.wearCount).toBe(1);

    await agent.post('/api/planner/2026-11-30/worn').send({ worn: false }).expect(200);
    await agent.post('/api/planner/2026-11-30/worn').send({ worn: false }).expect(200);
    expect((await Garment.findById(ids.shirt))?.wearCount).toBe(0);
  });

  it('protects worn days and refuses future wears', async () => {
    const { agent, outfitId } = await planned();
    await agent.post('/api/planner/2026-11-30/worn').send({ worn: true }).expect(200);
    await agent.put('/api/planner/2026-11-30').send({ outfitId }).expect(400);
    await agent.delete('/api/planner/2026-11-30').expect(400);

    await agent.put('/api/planner/2999-01-01').send({ outfitId }).expect(200);
    await agent.post('/api/planner/2999-01-01/worn').send({ worn: true }).expect(400);

    const { body } = await agent.get('/api/planner?from=2026-11-01&to=2026-12-31').expect(200);
    expect(body.plans).toHaveLength(1);
    expect(body.plans[0].outfit.items).toHaveLength(2);
    await agent.get('/api/planner?from=2026-01-01&to=2026-12-31').expect(400);
  });
});

describe('insights', () => {
  it('summarises wear, value and cost per wear', async () => {
    const { agent, ids } = await (async () => {
      const ctx = await setup();
      return { ...ctx, ids: await basics(ctx.agent) };
    })();
    await Garment.updateOne({ _id: ids.shirt }, { wearCount: 4 });
    // Bypasses Mongoose, which treats createdAt as read-only.
    await Garment.collection.updateOne({ _id: new mongoose.Types.ObjectId(ids.dress) }, { $set: { createdAt: new Date('2026-01-01') } });

    const { body } = await agent.get('/api/insights').expect(200);
    expect(body).toMatchObject({ pieces: 4, worn: 1, wears: 4, value: 3200, utilisation: 25 });
    expect(body.mostWorn[0].name).toBe('White shirt');
    expect(body.costPerWear[0]).toMatchObject({ name: 'White shirt', perWear: 300 });
    expect(body.neverWorn.map((piece: { name: string }) => piece.name)).toEqual(['Red dress']);
  });
});

describe('shopping', () => {
  it('drops the least important items until the plan fits the budget', async () => {
    const item = (name: string, priority: number, unitBudget: number) => ({
      name, category: 'top', priority, quantity: 1, unitBudget, reason: 'Fills a gap', searchQuery: name,
    });
    const { agent } = await setup({
      strategy: 'Basics first.',
      items: [item('Loafers', 3, 2500), item('White tee', 1, 600), item('Chinos', 2, 1500)],
    });
    const { body } = await agent.post('/api/shopping/plan').send({ budget: 2500, goal: 'office' }).expect(200);
    expect(body.plan.items.map((i: { name: string }) => i.name)).toEqual(['White tee', 'Chinos']);
    expect(body.plan.total).toBe(2100);
    expect(body.plan.items[0].links[2].url).toBe('https://www.amazon.in/s?k=White%20tee');
    await agent.post('/api/shopping/plan').send({ budget: 100 }).expect(400);
  });
});

describe('stylist chat', () => {
  it('keeps a conversation and only saves it once the AI answers', async () => {
    const { agent } = await setup(new Error('boom'), 'Wear the **White shirt**.', 'Add the **Sneakers**.');
    await addPiece(agent, 'White shirt', 'top');

    await agent.post('/api/chat').send({ message: 'Hi' }).expect(502);
    expect(await Conversation.countDocuments()).toBe(0);

    const first = (await agent.post('/api/chat').send({ message: 'What should I wear?' }).expect(200)).body;
    expect(first.messages[1].content).toContain('White shirt');
    await agent.post('/api/chat').send({ message: 'Shoes?', conversationId: first.conversation.id }).expect(200);

    const { body } = await agent.get(`/api/chat/${first.conversation.id}`).expect(200);
    expect(body.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    await agent.delete(`/api/chat/${first.conversation.id}`).expect(204);
    expect(await Message.countDocuments()).toBe(0);
  });
});

describe('studio', () => {
  it('saves a colour analysis to the account', async () => {
    const swatch = (name: string, hex: string) => ({ name, hex });
    const { agent } = await setup({
      isUsable: true,
      problem: '',
      season: 'autumn',
      undertone: 'warm',
      confidence: 'high',
      summary: 'Rich, warm colours suit you.',
      best: [swatch('Rust', '#b7410e'), swatch('Olive', '#708238'), swatch('Mustard', '#e1ad01'), swatch('Teal', '#008080')],
      neutrals: [swatch('Camel', '#c19a6b')],
      avoid: [swatch('Icy pink', '#f8d7e3')],
    });
    const { body } = await agent.post('/api/studio/palette').attach('photo', PNG, 'me.png').expect(200);
    expect(body.palette.best).toHaveLength(4);
    expect((await agent.get('/api/auth/me').expect(200)).body.user.palette.season).toBe('autumn');
    await agent.delete('/api/studio/palette').expect(204);
    expect((await agent.get('/api/auth/me').expect(200)).body.user.palette).toBeNull();
  });

  it('try-on needs a piece with a photo and returns the generated image', async () => {
    const { agent, model } = await setup();
    const bare = await addPiece(agent, 'Plain top', 'top');
    await agent.post('/api/studio/try-on').field('data', JSON.stringify({ garmentId: bare })).attach('photo', PNG, 'me.png').expect(400);

    const withPhoto = (await agent.post('/api/wardrobe').field('data', JSON.stringify({ name: 'Kurta', category: 'ethnic' })).attach('image', PNG, 'k.png').expect(201)).body.item.id;
    model.models.generateContent = async () => ({ candidates: [{ content: { parts: [{ inlineData: { data: PNG.toString('base64'), mimeType: 'image/png' } }] } }] });
    const { body } = await agent.post('/api/studio/try-on').field('data', JSON.stringify({ garmentId: withPhoto })).attach('photo', PNG, 'me.png').expect(200);
    expect(body.image).toMatch(/^data:image\/png;base64,/);
  });
});

describe('account', () => {
  it('updates the profile and exports everything', async () => {
    const { agent } = await setup();
    await addPiece(agent, 'White shirt', 'top');
    await agent.patch('/api/account').send({ city: 'Pune' }).expect(200);
    const res = await agent.get('/api/account/export').expect(200);
    expect(res.headers['content-disposition']).toMatch(/attachment/);
    expect(res.body.user.city).toBe('Pune');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.garments).toHaveLength(1);
  });

  it('deletes the account and all its data after the email is retyped', async () => {
    const { app, agent, dir } = await setup();
    const ravi = await signedInAgent(app, 'ravi@example.com');
    await addPiece(ravi, 'Ravi shirt', 'top');
    const ids = await basics(agent);
    await agent.post('/api/wardrobe').field('data', JSON.stringify({ name: 'Kurta', category: 'ethnic' })).attach('image', PNG, 'k.png').expect(201);
    await agent.post('/api/outfits').send({ title: 'Classic', itemIds: [ids.shirt, ids.jeans] }).expect(201);

    await agent.delete('/api/account').send({ email: 'wrong@example.com' }).expect(400);
    await agent.delete('/api/account').send({ email: 'ASHA@example.com' }).expect(204);

    await agent.get('/api/auth/me').expect(401);
    expect(await User.countDocuments()).toBe(1);
    expect(await Garment.countDocuments()).toBe(1);
    expect(await Outfit.countDocuments()).toBe(0);
    const { readdir } = await import('node:fs/promises');
    expect(await readdir(dir)).toEqual([]);
  });
});

describe('GridFS image store', () => {
  it('saves, reads and removes photos per owner', async () => {
    const store = new GridFsImageStore();
    const owner = new mongoose.Types.ObjectId().toString();
    const key = await store.save(owner, PNG, 'png');
    expect(Buffer.compare(await store.read(key), PNG)).toBe(0);
    await store.save(owner, PNG, 'png');
    await store.removeAllForOwner(owner);
    await expect(store.read(key)).rejects.toThrow();
    await store.remove(key);
  });
});
