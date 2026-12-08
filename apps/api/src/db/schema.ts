import type { ColumnType, Generated } from 'kysely';

/**
 * Hand-written to match `migrations/` (ADR 0011). The migration test checks
 * every table and column here exists.
 */
export interface UsersTable {
  id: Generated<string>;
  email: string;
  password_hash: string;
  created_at: Generated<Date>;
}

/** Owned by the auth module; no RLS (ADR 0010). `id` is sha256(cookie token). */
export interface SessionsTable {
  id: string;
  user_id: string;
  created_at: Date;
  expires_at: Date;
  last_active_at: Date;
  mfa: ColumnType<unknown, string | null, string | null> | null;
  metadata: ColumnType<unknown, string | null, string | null> | null;
}

/** User-owned: RLS policy `documents_owner`. */
export interface DocumentsTable {
  id: Generated<string>;
  user_id: string;
  title: string;
  created_at: Generated<Date>;
}

/** User-owned: RLS policy `chats_owner`. */
export interface ChatsTable {
  id: Generated<string>;
  user_id: string;
  title: string;
  created_at: Generated<Date>;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
  documents: DocumentsTable;
  chats: ChatsTable;
}
