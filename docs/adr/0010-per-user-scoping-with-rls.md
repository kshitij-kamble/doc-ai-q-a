# 0010. Per-user scoping: scoped data access plus Postgres row-level security

- Status: accepted
- Date: 2026-12-09
- Supersedes: —
- Superseded-by: —

## Context

No data is shared between users (ADR 0003: every row carries `user_id`).
Leaking another user's passages into an answer or citation is this product's
worst failure, and hybrid retrieval will be raw SQL that a helper layer can't
fully wrap. Ingest workers run outside any HTTP request. Alternatives:
- Developer discipline (`WHERE user_id = $1` everywhere): a single forgotten filter leaks data.
- Scoped data-access layer alone: raw SQL can still get around it.
- RLS alone: enforced by the database, but failures show up as confusing empty
  results, and nothing in the app's types signals ownership.

## Decision

Two independent layers:

1. **Scoped data access in the app.** Request handlers and jobs never touch the
   raw Kysely instance. They get a scoped handle, built from `@CurrentUser()` or
   from a job's `userId`, that opens a transaction, runs
   `SET LOCAL app.user_id = '<uuid>'`, and whose helpers always filter by and
   insert `user_id`.
2. **Postgres RLS as the backstop.** Every user-owned table has RLS enabled and
   a policy `user_id = current_setting('app.user_id', true)::uuid` for all commands.
   With the setting missing, no rows are visible.

Database roles: migrations run as `doc_ai_owner`, which owns the tables. The app
and workers connect as `doc_ai_app`, which owns nothing, is not a superuser and
has no `BYPASSRLS`. Postgres skips RLS for the table owner, superusers and
`BYPASSRLS` roles. Requesting another user's row by id returns 404, because
neither layer finds it.

## Consequences

- A leak needs two independent mistakes. Raw SQL and workers are covered by RLS.
- Every scoped query runs in a transaction on one pooled connection. Long-lived
  work (an SSE answer stream) must not hold that transaction open while waiting
  on OpenAI.
- Foreign-key and unique checks bypass RLS, so cross-user ids must not be
  usable as foreign keys from user input (validate ownership first).
- Tables not owned by a user (`users`, `sessions`) are accessed only through
  the auth module, with no RLS, and are documented as such.
- `user_id` filters on HNSW vector search act as post-filters and affect
  recall. That's for the retrieval arc to handle.
- Undoing this means dropping the policies and roles. The scoped layer can stay.
