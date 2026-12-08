import type { Server } from 'node:http';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { inject } from 'vitest';
import { configureApp } from '../../src/app.setup.js';

/** The real app on the shared test database, configured exactly like main.ts. */
export async function createTestApp(): Promise<NestExpressApplication<Server>> {
  process.env.DATABASE_URL = inject('testDatabase').appUrl;
  const { AppModule } = await import('../../src/app.module.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication<Server>>({
    bodyParser: false,
  });
  configureApp(app);
  await app.init();
  return app;
}

let counter = 0;
export function uniqueEmail(label = 'user'): string {
  counter += 1;
  return `${label}-${process.pid}-${Date.now()}-${counter}@example.test`;
}

export const PASSWORD = 'correct horse battery';

/**
 * A client that sends the session cookie of a fresh signed-up user.
 * supertest's own agent won't: its cookie jar drops `Secure` cookies over
 * plain http, though browsers keep them for localhost.
 */
export async function signedUpAgent(app: NestExpressApplication<Server>, label?: string) {
  const email = uniqueEmail(label);
  const res = await request(app.getHttpServer())
    .post('/api/auth/signup')
    .send({ email, password: PASSWORD })
    .expect(201);
  const cookie = sessionCookie(res.headers['set-cookie']);
  const server = app.getHttpServer();
  const agent = {
    cookie,
    get: (url: string) => request(server).get(url).set('Cookie', cookie),
    post: (url: string) => request(server).post(url).set('Cookie', cookie),
  };
  return { agent, email, user: res.body.user as { id: string; email: string } };
}

/** `name=value` of the session cookie from a Set-Cookie header. */
export function sessionCookie(setCookie: string | string[] | undefined): string {
  const first = ([] as string[]).concat(setCookie ?? []).find((c) => c.startsWith('__Host-sid='));
  if (!first) throw new Error('no session cookie was set');
  return first.split(';')[0] as string;
}
