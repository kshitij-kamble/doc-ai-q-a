import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { Inject, Injectable } from '@nestjs/common';
import type { Kysely, Selectable } from 'kysely';
import { KYSELY } from '../db/database.constants.js';
import type { Database, SessionsTable } from '../db/schema.js';

/**
 * Sessions in Postgres (ADR 0009). The package hashes the cookie token, so
 * `id` is already sha256(token). `sessions` and `users` have no RLS: only
 * this module touches them (ADR 0010).
 */
@Injectable()
export class KyselySessionStore implements SessionStore {
  constructor(
    @Inject(KYSELY) private readonly db: Kysely<Database>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.db
      .selectFrom('sessions')
      // Left join: a session whose user is gone still loads, and validate() ends it.
      .leftJoin('users', 'users.id', 'sessions.user_id')
      .selectAll('sessions')
      // Only these two: `extra.user` becomes @CurrentUser(), never the password hash.
      .select(['users.email as user_email'])
      .where('sessions.id', '=', id)
      .executeTakeFirst();
    if (!row) return undefined;
    const { user_email, ...session } = row;
    const record = toRecord(session);
    return user_email === null
      ? record
      : { ...record, extra: { user: { id: session.user_id, email: user_email } } };
  }

  async createSession(record: SessionRecord): Promise<void> {
    // Keeps the table bounded: expired sessions are dead either way. "Now" is
    // the new session's createdAt, from SessionService's clock, not this host's.
    await this.db.deleteFrom('sessions').where('expires_at', '<=', record.createdAt).execute();
    await this.db
      .insertInto('sessions')
      .values({
        id: record.id,
        user_id: record.userId,
        created_at: record.createdAt,
        expires_at: record.expiresAt,
        last_active_at: record.lastActiveAt,
        mfa: json(record.mfa),
        metadata: json(record.metadata),
      })
      .execute();
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.db
      .updateTable('sessions')
      .set({ last_active_at: lastActiveAt })
      .where('id', '=', id)
      .where('last_active_at', '<', lastActiveAt)
      .execute();
  }

  async deleteSession(id: string): Promise<boolean> {
    const result = await this.db.deleteFrom('sessions').where('id', '=', id).executeTakeFirst();
    return result.numDeletedRows > 0n;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.db
      .selectFrom('sessions')
      .selectAll()
      .where('user_id', '=', userId)
      .execute();
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.deleteFrom('sessions').where('user_id', '=', userId).execute();
  }
}

function json(value: unknown): string | null {
  return value === undefined || value === null ? null : JSON.stringify(value);
}

function toRecord(row: Selectable<SessionsTable>): SessionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    lastActiveAt: row.last_active_at,
    ...(row.mfa ? { mfa: row.mfa as SessionRecord['mfa'] } : {}),
    ...(row.metadata ? { metadata: row.metadata as Record<string, unknown> } : {}),
  };
}
