import type { Document } from '@doc-ai/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ScopedDb } from '../db/scoped-db.js';

const columns = ['id', 'title', 'created_at'] as const;

function toDocument(row: { id: string; title: string; created_at: Date }): Document {
  return { id: row.id, title: row.title, createdAt: row.created_at.toISOString() };
}

/** Every query runs in `ScopedDb.run` (RLS) and filters by `user_id` too (ADR 0010). */
@Injectable()
export class DocumentsService {
  constructor(private readonly db: ScopedDb) {}

  list(userId: string): Promise<Document[]> {
    return this.db.run(userId, async (trx) => {
      const rows = await trx
        .selectFrom('documents')
        .select(columns)
        .where('user_id', '=', userId)
        .orderBy('created_at', 'desc')
        .execute();
      return rows.map(toDocument);
    });
  }

  create(userId: string, title: string): Promise<Document> {
    return this.db.run(userId, async (trx) => {
      const row = await trx
        .insertInto('documents')
        .values({ user_id: userId, title })
        .returning(columns)
        .executeTakeFirstOrThrow();
      return toDocument(row);
    });
  }

  /** Another user's id, a missing id: both 404. */
  get(userId: string, id: string): Promise<Document> {
    return this.db.run(userId, async (trx) => {
      const row = await trx
        .selectFrom('documents')
        .select(columns)
        .where('id', '=', id)
        .where('user_id', '=', userId)
        .executeTakeFirst();
      if (!row) throw new NotFoundException();
      return toDocument(row);
    });
  }
}
