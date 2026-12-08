import { type Kysely, sql } from 'kysely';

/**
 * The RLS pattern every user-owned table gets (ADR 0010). `current_setting`
 * reads back '' (not NULL) on a pooled connection that had it set in an
 * earlier transaction, hence the nullif.
 */
export async function userOwned(db: Kysely<unknown>, table: string): Promise<void> {
  const t = sql.table(table);
  const scope = sql`user_id = nullif(current_setting('app.user_id', true), '')::uuid`;
  await sql`alter table ${t} enable row level security`.execute(db);
  await sql`create policy ${sql.id(`${table}_owner`)} on ${t} using (${scope}) with check (${scope})`.execute(
    db,
  );
}
