import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { User } from '../src/models/User.js';
import { buildApp, signedInAgent, useTestDatabase } from './helpers.js';

useTestDatabase();

let built: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => {
  built = await buildApp();
});
afterAll(() => built.cleanup());

const sessionCookie = (res: request.Response) =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((cookie) => cookie.startsWith('styloom_session='));

describe('register', () => {
  it('creates the account, starts a session and never returns the password hash', async () => {
    const res = await request(built.app)
      .post('/api/auth/register')
      .send({ name: '  Asha ', email: 'Asha@Example.com', password: 'correct-horse-1' })
      .expect(201);

    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(res.body.user.id).toEqual(expect.any(String));
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(sessionCookie(res)).toMatch(/HttpOnly/i);
    expect(sessionCookie(res)).toMatch(/SameSite=Lax/i);

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$12\$/); // bcrypt, cost 12
  });

  it('rejects a second account with the same email (any letter case)', async () => {
    await signedInAgent(built.app, 'asha@example.com');
    const res = await request(built.app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'ASHA@example.com', password: 'another-pass-1' })
      .expect(409);
    expect(res.body.error).toMatch(/already exists/);
  });

  it('allows only one account when two sign-ups for one email race', async () => {
    const body = { name: 'Asha', email: 'race@example.com', password: 'correct-horse-1' };
    const results = await Promise.all([
      request(built.app).post('/api/auth/register').send(body),
      request(built.app).post('/api/auth/register').send(body),
    ]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(await User.countDocuments({ email: 'race@example.com' })).toBe(1);
  });

  it('validates the input', async () => {
    const res = await request(built.app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'not-an-email', password: 'short' })
      .expect(400);
    expect(res.body.issues.map((issue: { path: string }) => issue.path).sort()).toEqual(['email', 'password']);
  });
});

describe('login, me and logout', () => {
  it('signs in with the right password and returns the user from /me', async () => {
    await signedInAgent(built.app);
    const agent = request.agent(built.app);
    await agent.post('/api/auth/login').send({ email: 'asha@example.com', password: 'correct-horse-1' }).expect(200);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.email).toBe('asha@example.com');
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await signedInAgent(built.app);
    const wrongPassword = await request(built.app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'wrong-password' })
      .expect(401);
    const unknownEmail = await request(built.app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('rejects /me without a session or with a forged token', async () => {
    await request(built.app).get('/api/auth/me').expect(401);
    await request(built.app).get('/api/auth/me').set('Cookie', 'styloom_session=forged.token.value').expect(401);
  });

  it('ends the session on logout', async () => {
    const agent = await signedInAgent(built.app);
    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  it('blocks password guessing after 20 attempts', async () => {
    const fresh = await buildApp(); // its own rate-limit counters
    try {
      const attempt = () =>
        request(fresh.app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'guess' });
      for (let i = 0; i < 20; i += 1) expect((await attempt()).status).toBe(401);
      const blocked = await attempt();
      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toMatch(/Too many attempts/);
    } finally {
      await fresh.cleanup();
    }
  });

  it('rejects a valid cookie once the account no longer exists', async () => {
    const agent = await signedInAgent(built.app);
    await User.deleteMany({});
    await agent.get('/api/auth/me').expect(401);
  });
});
