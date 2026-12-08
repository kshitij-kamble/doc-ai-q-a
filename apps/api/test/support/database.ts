import { randomBytes } from 'node:crypto';
import { sql } from 'kysely';
import { loadEnv, requireEnv } from '../../src/config/env.js';
import { bootstrapRoles, connect, migrateToLatest } from '../../src/db/migrate.js';

export interface TestDatabase {
  name: string;
  adminUrl: string;
  ownerUrl: string;
  appUrl: string;
}

export function withDatabase(url: string, name: string): string {
  const u = new URL(url);
  u.pathname = `/${name}`;
  return u.toString();
}

/**
 * A throwaway database: created as the admin, roles bootstrapped and, unless
 * `migrate` is false, migrated as the owner. Same role names as dev.
 */
export async function createTestDatabase({ migrate = true } = {}): Promise<TestDatabase> {
  loadEnv();
  const admin = requireEnv('DATABASE_ADMIN_URL');
  const name = `docai_test_${randomBytes(6).toString('hex')}`;
  const db = connect(admin, 1);
  try {
    await sql`create database ${sql.id(name)}`.execute(db);
  } finally {
    await db.destroy();
  }
  const t: TestDatabase = {
    name,
    adminUrl: withDatabase(admin, name),
    ownerUrl: withDatabase(requireEnv('DATABASE_OWNER_URL'), name),
    appUrl: withDatabase(requireEnv('DATABASE_URL'), name),
  };
  await bootstrapRoles(t.adminUrl, t.ownerUrl, t.appUrl);
  if (migrate) await migrateToLatest(t.ownerUrl);
  return t;
}

export async function dropTestDatabase({ name }: TestDatabase): Promise<void> {
  const db = connect(requireEnv('DATABASE_ADMIN_URL'), 1);
  try {
    await sql`drop database if exists ${sql.id(name)} with (force)`.execute(db);
  } finally {
    await db.destroy();
  }
}
