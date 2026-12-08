import type { User } from '@doc-ai/shared';
import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { KYSELY } from '../db/database.constants.js';
import type { Database } from '../db/schema.js';

/** `users` has no RLS: only the auth module reads it (ADR 0010). Emails arrive normalised. */
@Injectable()
export class UsersRepository {
  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /** The new user, or `null` when the email is taken. */
  async insert(email: string, passwordHash: string): Promise<User | null> {
    const row = await this.db
      .insertInto('users')
      .values({ email, password_hash: passwordHash })
      .onConflict((oc) => oc.column('email').doNothing())
      .returning(['id', 'email'])
      .executeTakeFirst();
    return row ?? null;
  }

  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | undefined> {
    const row = await this.db
      .selectFrom('users')
      .select(['id', 'email', 'password_hash'])
      .where('email', '=', email)
      .executeTakeFirst();
    return row && { user: { id: row.id, email: row.email }, passwordHash: row.password_hash };
  }
}
