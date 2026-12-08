# 0011. Kysely for data access and migrations

- Status: accepted
- Date: 2026-12-09
- Supersedes: —
- Superseded-by: —

## Context

The API and workers need a Postgres access layer and schema migrations. Core
queries (hybrid full-text + pgvector search with rank fusion, ADR 0003) are raw
SQL, RLS needs `SET LOCAL` on the transaction's connection (ADR 0010), and
policies, roles, HNSW and GIN indexes are DDL that ORMs don't model.
Alternatives:
- TypeORM 1.x (`@nestjs/typeorm`): native `vector`/`halfvec` columns and
  generated migrations, but raw `query()` results are untyped, and injected
  repositories use the shared pool, which skips the scoped RLS connection.
- Drizzle (`@nestjs/drizzle`): typed and schema-first with generated migrations.
  It's a close second; generated diffs still miss policies, roles and custom indexes.
- Prisma: pgvector only through `Unsupported`, and a heavier runtime.

## Decision

Use Kysely with its built-in `PostgresDialect` on a `pg` `Pool`.

- Types: a hand-written `Database` interface in `apps/api`, kept next to the
  migrations. We'll consider generated types (kysely-codegen) once the schema grows.
- Migrations: TypeScript files with `up`/`down` run by Kysely's `Migrator`
  (`kysely/migration`, tracked in `kysely_migration`, locked at the database
  level), through a small `pnpm db:migrate` script that connects as `doc_ai_owner`.
- Raw SQL goes through the `sql` template tag with an explicit result type
  (`sql<Row>`), and is executed on the scoped transaction.

## Consequences

- Hybrid search and RLS DDL are first-class, typed where it matters, with no ORM to work around.
- Migrations are written by hand, and keeping the `Database` interface in step
  with them is on us. A test applies all migrations to a fresh database and
  checks them against the interface.
- No entity classes or Nest repository injection: a small provider in Nest
  exposes the scoped handle from ADR 0010.
- `sql<T>` types are assertions, not checks. A wrong type compiles, so raw
  queries need integration tests against a real database.
- Switching later means rewriting queries. Migrations are plain SQL-ish
  TypeScript and carry over easily.
