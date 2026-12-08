import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  createTestApp,
  PASSWORD,
  sessionCookie,
  signedUpAgent,
  uniqueEmail,
} from './support/app.js';

let app: NestExpressApplication<Server>;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
});
afterAll(async () => {
  await app?.close();
});

describe('AC1: sign up, log in, log out', () => {
  it('signs up into a session, and logs out of it', async () => {
    const { agent, email } = await signedUpAgent(app);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body).toEqual({ user: { id: expect.any(String), email } });
    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  it('logs in with the right password', async () => {
    const { email } = await signedUpAgent(app);
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    expect(res.headers['set-cookie']?.[0]).toMatch(/^__Host-sid=.+; .*HttpOnly/i);
    expect(res.headers['set-cookie']?.[0]).toMatch(/; Secure/i);
    expect(res.headers['set-cookie']?.[0]).toMatch(/; SameSite=Lax/i);
    await http()
      .get('/api/auth/me')
      .set('Cookie', sessionCookie(res.headers['set-cookie']))
      .expect(200);
  });

  it('normalises the email', async () => {
    const email = uniqueEmail('Mixed');
    await http()
      .post('/api/auth/signup')
      .send({ email: `  ${email.toUpperCase()} `, password: PASSWORD })
      .expect(201);
    await http().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  });

  it('answers a wrong password and an unknown email identically', async () => {
    const { email } = await signedUpAgent(app);
    const wrong = await http()
      .post('/api/auth/login')
      .send({ email, password: 'not the password' })
      .expect(401);
    const unknown = await http()
      .post('/api/auth/login')
      .send({ email: uniqueEmail('nobody'), password: PASSWORD })
      .expect(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });

  it('rejects a taken email with 409, and bad input with 400', async () => {
    const { email } = await signedUpAgent(app);
    await http().post('/api/auth/signup').send({ email, password: PASSWORD }).expect(409);
    await http()
      .post('/api/auth/signup')
      .send({ email: 'not-an-email', password: PASSWORD })
      .expect(400);
    await http()
      .post('/api/auth/signup')
      .send({ email: uniqueEmail(), password: 'short' })
      .expect(400);
  });

  it('a logged-out cookie stays dead when replayed', async () => {
    const { email } = await signedUpAgent(app);
    const login = await http()
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    const sid = sessionCookie(login.headers['set-cookie']);
    await http().get('/api/auth/me').set('Cookie', sid).expect(200);
    await http().post('/api/auth/logout').set('Cookie', sid).expect(204);
    await http().get('/api/auth/me').set('Cookie', sid).expect(401);
  });

  it('@CurrentUser() is exactly { id, email }', async () => {
    const { agent } = await signedUpAgent(app);
    const { body } = await agent.get('/api/auth/me').expect(200);
    expect(Object.keys(body.user).sort()).toEqual(['email', 'id']);
  });
});

describe.each(['documents', 'chats'] as const)('AC2 and AC3: %s are per user', (resource) => {
  const singular = resource.slice(0, -1);

  it('lists only your own', async () => {
    const a = await signedUpAgent(app, 'a');
    const b = await signedUpAgent(app, 'b');
    await a.agent.post(`/api/${resource}`).send({ title: 'a1' }).expect(201);
    await a.agent.post(`/api/${resource}`).send({ title: 'a2' }).expect(201);
    await b.agent.post(`/api/${resource}`).send({ title: 'b1' }).expect(201);
    const listA = await a.agent.get(`/api/${resource}`).expect(200);
    const listB = await b.agent.get(`/api/${resource}`).expect(200);
    expect(listA.body[resource].map((d: { title: string }) => d.title)).toEqual(['a2', 'a1']);
    expect(listB.body[resource].map((d: { title: string }) => d.title)).toEqual(['b1']);
  });

  it("answers another user's id exactly like a missing or malformed one: 404", async () => {
    const a = await signedUpAgent(app, 'a');
    const b = await signedUpAgent(app, 'b');
    const created = await a.agent.post(`/api/${resource}`).send({ title: 'secret' }).expect(201);
    const id = created.body[singular].id as string;
    await a.agent.get(`/api/${resource}/${id}`).expect(200);
    const theirs = await b.agent.get(`/api/${resource}/${id}`).expect(404);
    const missing = await b.agent.get(`/api/${resource}/${randomUUID()}`).expect(404);
    const malformed = await b.agent.get(`/api/${resource}/not-a-uuid`).expect(404);
    expect(theirs.body).toEqual(missing.body);
    expect(missing.body).toEqual(malformed.body);
  });

  it('accepts JSON only: a form post is a 400', async () => {
    const { agent } = await signedUpAgent(app);
    await agent.post(`/api/${resource}`).type('form').send({ title: 'from a form' }).expect(400);
  });
});

describe('AC4: every non-public route answers 401 without a login', () => {
  /** The only routes allowed without a session. Adding one here is a deliberate act. */
  const PUBLIC = new Set(['GET /api/health', 'POST /api/auth/signup', 'POST /api/auth/login']);

  /** Read from Express's router at runtime, so new routes are covered without editing this test. */
  function routes(): { method: string; path: string }[] {
    const express = app.getHttpAdapter().getInstance() as {
      router: { stack: { route?: { path: string; methods: Record<string, boolean> } }[] };
    };
    return express.router.stack.flatMap((layer) =>
      layer.route
        ? Object.keys(layer.route.methods).map((m) => ({
            method: m.toUpperCase(),
            path: layer.route?.path ?? '',
          }))
        : [],
    );
  }

  it('finds the routes', () => {
    const all = routes().map((r) => `${r.method} ${r.path}`);
    for (const p of PUBLIC) expect(all).toContain(p);
    expect(all.length).toBeGreaterThan(PUBLIC.size);
  });

  it('every other route is 401', async () => {
    const checked: string[] = [];
    for (const { method, path } of routes()) {
      if (PUBLIC.has(`${method} ${path}`)) continue;
      const url = path.replace(/:[^/]+/g, randomUUID());
      const res = await request(app.getHttpServer())[method.toLowerCase() as 'get'](url).send({});
      expect(res.status, `${method} ${path}`).toBe(401);
      checked.push(`${method} ${path}`);
    }
    expect(checked).toEqual(
      expect.arrayContaining(['GET /api/auth/me', 'GET /api/documents', 'GET /api/chats']),
    );
  });

  it('public routes stay reachable', async () => {
    await http().get('/api/health').expect(200, { ok: true });
  });
});
