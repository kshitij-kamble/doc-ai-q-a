import { Inject, Injectable } from '@nestjs/common';
import { type Kysely, sql, type Transaction } from 'kysely';
import { KYSELY } from './database.constants.js';
import type { Database } from './schema.js';

export type ScopedTransaction = Transaction<Database>;

/**
 * The only way feature code reaches the database (ADR 0010). Each `run()` is
 * one transaction whose `app.user_id` is set, so Postgres RLS limits every
 * statement in it, builder or raw `sql`, to that user's rows. Feature code
 * still filters by `user_id` itself: either layer alone stops a leak.
 *
 * Keep the callback short: it holds a pooled connection. Never await OpenAI
 * or a stream inside it.
 */
@Injectable()
export class ScopedDb {
  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  run<T>(userId: string, fn: (trx: ScopedTransaction) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(async (trx) => {
      await sql`select set_config('app.user_id', ${userId}, true)`.execute(trx);
      return fn(trx);
    });
  }
}
