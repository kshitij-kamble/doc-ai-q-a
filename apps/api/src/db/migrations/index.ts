import type { Migration } from 'kysely/migration';
import * as m001 from './2026_12_09_001_auth_and_scoping.js';

/** Every migration, by name. Kysely runs them in name order. */
export const migrations: Record<string, Migration> = {
  '2026_12_09_001_auth_and_scoping': m001,
};
