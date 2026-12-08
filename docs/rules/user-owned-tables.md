---
title: Give every user-owned table RLS and reach it only through ScopedDb
scope: data
priority: must
status: active
appliesToKeywords: [migration, table, user_id, query, repository, kysely, rls, scoped]
appliesToPaths: [apps/api/src/db/**, apps/api/src/**/*.service.ts]
supersedes: []
---

**Why:** Leaking another user's documents, chunks or chats into an answer is this product's worst failure (ADR 0010). Two layers stop it, the app's `user_id` filter and Postgres RLS. Either one alone fails the first time someone forgets.

- A new table with user data gets `user_id uuid not null references users(id) on delete cascade` and `userOwned(db, '<table>')` (from `db/rls.ts`) in the same migration.
- Feature code runs every query in `ScopedDb.run(userId, trx => …)` and still filters by `user_id`. Raw SQL goes through `trx` too.
- Every new endpoint returning user data gets an e2e test that another user gets 404 (`apps/api/test/auth.e2e-spec.ts` shows the pattern).
- Don't import `db/database.constants` or `db/migrate` outside `db/` and `auth/` (Biome enforces this). Don't connect as the owner or admin role from the app.
- Don't hold a `ScopedDb.run` transaction open across OpenAI calls or streams.
