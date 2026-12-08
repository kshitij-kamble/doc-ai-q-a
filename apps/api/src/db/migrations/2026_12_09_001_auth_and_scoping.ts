import { type Kysely, sql } from 'kysely';
import { userOwned } from '../rls.js';

/** Runs as doc_ai_owner, which then owns every table (ADR 0010). */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    create table users (
      id            uuid primary key default gen_random_uuid(),
      email         text not null unique,
      password_hash text not null,
      created_at    timestamptz not null default now()
    )`.execute(db);

  await sql`
    create table sessions (
      id             text primary key,
      user_id        uuid not null references users(id) on delete cascade,
      created_at     timestamptz not null,
      expires_at     timestamptz not null,
      last_active_at timestamptz not null,
      mfa            jsonb,
      metadata       jsonb
    )`.execute(db);
  await sql`create index sessions_user_id_idx on sessions(user_id)`.execute(db);
  await sql`create index sessions_expires_at_idx on sessions(expires_at)`.execute(db);

  for (const table of ['documents', 'chats']) {
    const t = sql.table(table);
    await sql`
      create table ${t} (
        id         uuid primary key default gen_random_uuid(),
        user_id    uuid not null references users(id) on delete cascade,
        title      text not null check (length(title) between 1 and 200),
        created_at timestamptz not null default now()
      )`.execute(db);
    await sql`create index ${sql.id(`${table}_user_id_idx`)} on ${t}(user_id, created_at desc)`.execute(
      db,
    );
    await userOwned(db, table);
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  for (const table of ['chats', 'documents', 'sessions', 'users']) {
    await sql`drop table ${sql.table(table)}`.execute(db);
  }
}
