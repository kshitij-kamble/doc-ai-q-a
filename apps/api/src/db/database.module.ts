import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { requireEnv } from '../config/env.js';
import { KYSELY } from './database.constants.js';
import { connect } from './migrate.js';
import type { Database } from './schema.js';
import { ScopedDb } from './scoped-db.js';

/** Connects as doc_ai_app (DATABASE_URL): no table owner, no BYPASSRLS, so RLS applies. */
@Global()
@Module({
  providers: [
    { provide: KYSELY, useFactory: () => connect<Database>(requireEnv('DATABASE_URL')) },
    ScopedDb,
  ],
  exports: [KYSELY, ScopedDb],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
