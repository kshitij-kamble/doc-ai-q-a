import { pathToFileURL } from 'node:url';
import { Kysely, PostgresDialect, sql } from 'kysely';
import { type MigrationResultSet, Migrator, NO_MIGRATIONS } from 'kysely/migration';
import pg from 'pg';
import { loadEnv, requireEnv } from '../config/env.js';
import { migrations } from './migrations/index.js';

export const OWNER_ROLE = 'doc_ai_owner';
export const APP_ROLE = 'doc_ai_app';

export function connect<DB>(connectionString: string, max = 10): Kysely<DB> {
  return new Kysely<DB>({
    dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString, max }) }),
  });
}

function credentials(url: string): { user: string; password: string; database: string } {
  const u = new URL(url);
  return {
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.slice(1),
  };
}

/**
 * Creates the owner and app roles (cluster-wide, idempotent) and grants them
 * what ADR 0010 says on the target database. Runs as a superuser; roles and
 * passwords come from the owner and app URLs.
 */
export async function bootstrapRoles(adminUrl: string, ownerUrl: string, appUrl: string) {
  const owner = credentials(ownerUrl);
  const app = credentials(appUrl);
  if (owner.user !== OWNER_ROLE || app.user !== APP_ROLE) {
    throw new Error(`DATABASE_OWNER_URL must use ${OWNER_ROLE} and DATABASE_URL ${APP_ROLE}`);
  }
  const db = connect(adminUrl, 1);
  try {
    for (const { user, password } of [owner, app]) {
      const role = sql.id(user);
      // Advisory lock: parallel bootstraps (test workers, replicas) would race on CREATE ROLE.
      await db.transaction().execute(async (trx) => {
        await sql`select pg_advisory_xact_lock(hashtext('doc_ai_bootstrap_roles'))`.execute(trx);
        const { rows } = await sql`select 1 from pg_roles where rolname = ${user}`.execute(trx);
        const verb = rows.length ? sql`alter role` : sql`create role`;
        await sql`${verb} ${role} login nosuperuser nobypassrls nocreatedb nocreaterole password ${sql.lit(password)}`.execute(
          trx,
        );
      });
    }
    const database = sql.id(owner.database);
    await sql`grant connect on database ${database} to ${sql.id(OWNER_ROLE)}, ${sql.id(APP_ROLE)}`.execute(
      db,
    );
    await sql`grant usage, create on schema public to ${sql.id(OWNER_ROLE)}`.execute(db);
    await sql`grant usage on schema public to ${sql.id(APP_ROLE)}`.execute(db);
    await sql`alter default privileges for role ${sql.id(OWNER_ROLE)} in schema public
      grant select, insert, update, delete on tables to ${sql.id(APP_ROLE)}`.execute(db);
  } finally {
    await db.destroy();
  }
}

function migrator(db: Kysely<unknown>): Migrator {
  return new Migrator({ db, provider: { getMigrations: async () => migrations } });
}

function check({ error, results }: MigrationResultSet): void {
  for (const r of results ?? []) {
    console.log(`${r.status === 'Success' ? 'ok  ' : 'FAIL'} ${r.direction} ${r.migrationName}`);
  }
  if (error) throw error;
}

/** Runs pending migrations as the owner role. */
export async function migrateToLatest(ownerUrl: string): Promise<void> {
  const db = connect(ownerUrl, 1);
  try {
    check(await migrator(db).migrateToLatest());
  } finally {
    await db.destroy();
  }
}

/** Reverts every migration. For tests and `db:reset`. */
export async function migrateToZero(ownerUrl: string): Promise<void> {
  const db = connect(ownerUrl, 1);
  try {
    check(await migrator(db).migrateTo(NO_MIGRATIONS));
  } finally {
    await db.destroy();
  }
}

async function main(): Promise<void> {
  loadEnv();
  const adminUrl = requireEnv('DATABASE_ADMIN_URL');
  const ownerUrl = requireEnv('DATABASE_OWNER_URL');
  const appUrl = requireEnv('DATABASE_URL');
  await bootstrapRoles(adminUrl, ownerUrl, appUrl);
  if (process.argv.includes('--reset')) {
    if (process.env.NODE_ENV === 'production')
      throw new Error('db:reset refuses to run in production');
    await migrateToZero(ownerUrl);
  }
  await migrateToLatest(ownerUrl);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
