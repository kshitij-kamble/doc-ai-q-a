import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { type Kysely, sql } from 'kysely';
import { KyselySessionStore } from '../src/auth/kysely-session.store.js';
import { connect } from '../src/db/migrate.js';
import type { Database } from '../src/db/schema.js';
import { createTestDatabase, dropTestDatabase, type TestDatabase } from './support/database.js';

/**
 * The package's own store contract. Its cases use made-up user ids
 * (`user-<uuid>`, no users row), so this database makes `sessions.user_id`
 * and `users.id` plain text and drops the foreign keys. Everything the store does is unchanged.
 */
let t: TestDatabase;
let db: Kysely<Database>;

beforeAll(async () => {
  t = await createTestDatabase();
  const owner = connect(t.ownerUrl, 1);
  // users.id becomes text too, so the store's join still type-checks in Postgres.
  for (const statement of [
    sql`alter table sessions drop constraint sessions_user_id_fkey, alter column user_id type text`,
    sql`alter table documents drop constraint documents_user_id_fkey`,
    sql`alter table chats drop constraint chats_user_id_fkey`,
    sql`alter table users alter column id drop default, alter column id type text`,
  ]) {
    await statement.execute(owner);
  }
  await owner.destroy();
  db = connect<Database>(t.appUrl);
});

afterAll(async () => {
  await db?.destroy();
  if (t) await dropTestDatabase(t);
});

const storage = { registerSource: () => {} } as unknown as AuthenticationStorage;
const cases = authenticationStoreContract(
  () => ({ sessions: new KyselySessionStore(db, storage) }),
  { contracts: ['sessions'], concurrent: true },
);

describe('KyselySessionStore contract', () => {
  for (const c of cases) {
    it(c.name, () => c.run());
  }
});
