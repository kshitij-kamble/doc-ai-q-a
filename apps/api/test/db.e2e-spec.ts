import { randomUUID } from 'node:crypto';
import { type Kysely, sql } from 'kysely';
import { inject } from 'vitest';
import {
  APP_ROLE,
  connect,
  migrateToLatest,
  migrateToZero,
  OWNER_ROLE,
} from '../src/db/migrate.js';
import type { Database } from '../src/db/schema.js';
import { ScopedDb } from '../src/db/scoped-db.js';
import { createTestDatabase, dropTestDatabase } from './support/database.js';

describe('migrations', () => {
  it('apply to an empty database, revert, and apply again', async () => {
    const t = await createTestDatabase({ migrate: false });
    const tables = async () => {
      const db = connect(t.adminUrl, 1);
      const { rows } = await sql<{ tablename: string }>`
        select tablename from pg_tables where schemaname = 'public' and tablename not like 'kysely_%'
        order by tablename`.execute(db);
      await db.destroy();
      return rows.map((r) => r.tablename);
    };
    try {
      await migrateToLatest(t.ownerUrl);
      expect(await tables()).toEqual(['chats', 'documents', 'sessions', 'users']);
      await migrateToZero(t.ownerUrl);
      expect(await tables()).toEqual([]);
      await migrateToLatest(t.ownerUrl);
      expect(await tables()).toEqual(['chats', 'documents', 'sessions', 'users']);
    } finally {
      await dropTestDatabase(t);
    }
  });
});

describe('roles and row-level security (ADR 0010)', () => {
  let admin: Kysely<Database>;
  let app: Kysely<Database>;
  let scoped: ScopedDb;
  const userA = randomUUID();
  const userB = randomUUID();

  beforeAll(async () => {
    const t = inject('testDatabase');
    admin = connect<Database>(t.adminUrl, 2);
    // One connection, so the "no carry-over" test really reuses it.
    app = connect<Database>(t.appUrl, 1);
    scoped = new ScopedDb(app);
    // Seeded as admin (superuser bypasses RLS): two users, a document and a chat each.
    for (const id of [userA, userB]) {
      await admin
        .insertInto('users')
        .values({ id, email: `${id}@example.test`, password_hash: 'x' })
        .execute();
      await admin
        .insertInto('documents')
        .values({ user_id: id, title: `doc of ${id}` })
        .execute();
      await admin
        .insertInto('chats')
        .values({ user_id: id, title: `chat of ${id}` })
        .execute();
    }
  });

  afterAll(async () => {
    await admin?.destroy();
    await app?.destroy();
  });

  it(`${APP_ROLE} is not a superuser, has no BYPASSRLS and owns no table`, async () => {
    const { rows } = await sql<{ rolsuper: boolean; rolbypassrls: boolean }>`
      select rolsuper, rolbypassrls from pg_roles where rolname = ${APP_ROLE}`.execute(admin);
    expect(rows).toEqual([{ rolsuper: false, rolbypassrls: false }]);
    const owned = await sql`
      select tablename from pg_tables where schemaname = 'public' and tableowner = ${APP_ROLE}`.execute(
      admin,
    );
    expect(owned.rows).toEqual([]);
    const ownerOwned = await sql<{ tablename: string }>`
      select tablename from pg_tables where schemaname = 'public' and tableowner <> ${OWNER_ROLE}`.execute(
      admin,
    );
    expect(ownerOwned.rows).toEqual([]);
  });

  it('every table with a user_id column, except sessions, has RLS and an owner policy', async () => {
    const { rows } = await sql<{ table: string; rls: boolean; policies: number }>`
      select c.relname as table, c.relrowsecurity as rls,
             (select count(*)::int from pg_policies p where p.tablename = c.relname) as policies
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
      where c.relkind = 'r'
        and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'user_id')
        and c.relname <> 'sessions'
      order by c.relname`.execute(admin);
    expect(rows.map((r) => r.table)).toEqual(['chats', 'documents']);
    for (const r of rows) expect(r, r.table).toMatchObject({ rls: true, policies: 1 });
  });

  it.each(['documents', 'chats'] as const)(
    'with no app.user_id, %s shows no rows',
    async (table) => {
      const rows = await app.selectFrom(table).selectAll().execute();
      expect(rows).toEqual([]);
    },
  );

  it.each(['documents', 'chats'] as const)(
    'RLS rejects inserting a row for another user into %s',
    async (table) => {
      await expect(
        scoped.run(userA, (trx) =>
          trx.insertInto(table).values({ user_id: userB, title: 'x' }).execute(),
        ),
      ).rejects.toThrow(/row-level security/);
    },
  );

  it('a scoped run sees only its own rows, through the builder and raw sql, with no user filter', async () => {
    const seen = await scoped.run(userA, async (trx) => ({
      builder: await trx.selectFrom('documents').select('user_id').execute(),
      raw: (await sql<{ user_id: string }>`select user_id from chats`.execute(trx)).rows,
    }));
    expect(seen.builder).toEqual([{ user_id: userA }]);
    expect(seen.raw).toEqual([{ user_id: userA }]);
  });

  it('the setting does not carry over to the next use of the pooled connection', async () => {
    await scoped.run(userA, async () => {});
    const { rows } = await sql<{
      v: string | null;
    }>`select current_setting('app.user_id', true) as v`.execute(app);
    expect(rows[0]?.v ?? '').toBe('');
    expect(await app.selectFrom('documents').selectAll().execute()).toEqual([]);
  });
});
