# Brainstorm — auth-and-user-scoping

_Entered 2026-12-08._

Two separate questions: **how a request proves who it is** (auth), and **how every query is held to that user** (scoping).

## Docs consulted

- MDN `EventSource()`: the only option is `withCredentials`; there's no way to set custom headers such as `Authorization`.
- NestJS docs, Authentication (`@nestjs/authentication` 1.0.0, peer `@nestjs/core ^12`): a global guard denies by default and returns 401; `@Public()` opts a route out; `SessionCookieProvider` / JWT bearer providers; `@CurrentUser()`. The Passport and hand-written JWT recipes are now separate pages.
- OWASP Password Storage: Argon2id with at least m=19 MiB, t=2, p=1. Store the parameters with the hash (PHC string). bcrypt only for legacy systems.
- OWASP Session Management: IDs need at least 64 bits of entropy (128-bit from a CSPRNG for custom IDs). Cookies `HttpOnly`, `Secure`, `SameSite=Strict|Lax`, `__Host-` prefix. Regenerate the ID on login. The server may store a SHA-256 of the token instead of the token itself.
- PostgreSQL Row Security: once RLS is enabled with no policy, every row is denied. Superusers, `BYPASSRLS` roles and normally the table **owner** bypass RLS (`FORCE ROW LEVEL SECURITY` covers the owner only). Foreign-key and unique checks bypass RLS.

## Prior art

- **ChatPDF / NotebookLM / Perplexity:** each has accounts with an opaque session and per-user libraries. Nothing is shared by default. Sharing is an explicit, separate feature.
- **Multi-tenant Postgres pattern** (e.g. Supabase, Crunchy's RLS write-ups): a `user_id` column on every row, plus RLS policies keyed on a per-transaction setting as a backstop to app-side filtering.

## Axis 1: auth mechanism

| | Option | For | Against |
|---|---|---|---|
| **A** | **Server-side sessions in Postgres, opaque `HttpOnly` cookie** | Works with plain `EventSource` (same origin). Logout and revocation are just deleting a row. No token sits in JS memory where XSS could read it. The NestJS package ships `SessionCookieProvider`. We already run Postgres. | One DB lookup per request (cheap, indexed). Needs CSRF thought (see below). |
| B | JWT access token in `Authorization` + refresh cookie | Stateless, the usual pattern for mobile apps and third-party API clients. | `EventSource` can't send the header, so we'd need a fetch-based SSE client or a token in the URL, which ends up in logs. Logout and revocation need a denylist, i.e. state anyway. Two token types to manage. |
| C | JWT inside an `HttpOnly` cookie | Cookie-friendly for SSE. | Combines the downsides of B and A: no easy revocation, and still needs CSRF handling. Nothing to gain while we have one server and one DB. |
| D | *Contrarian:* hosted auth (Clerk / Auth0 / Supabase Auth) | Password reset, OAuth and MFA come for free. | Vendor lock-in and cost. The public repo needs keys to run. Their tokens are JWTs, so the SSE problem from B comes back. Workers still need our own `user_id`. |

**Chosen: A.** Driven by SSE (ADR 0006 already expects cookies), plus easy revocation. If we add a public API later, bearer tokens can be added as a second provider without changing anything else.

Details for A:
- Token: 32 random bytes (256-bit), sent as base64url in the cookie. The DB stores `sha256(token)`, so a leaked DB dump can't be replayed.
- Cookie: `HttpOnly; Secure; SameSite=Lax; Path=/`, with the `__Host-` prefix in production. In dev the Vite proxy (:5173 → :3000) keeps everything same-origin. _Prep: check whether browsers accept `Secure`/`__Host-` cookies on `http://localhost`; if not, use a plain name in dev._
- Lifetime: 7 days idle and 30 days absolute. Each login creates a new session (this is the "regenerate on login" rule). Logout deletes it.
- CSRF: `SameSite=Lax` already stops cookies on cross-site POST. On top of that, mutating routes only accept `application/json`, which a cross-site form can't send without a CORS preflight. No CSRF token for now.
- Passwords: Argon2id, m=19456 KiB, t=2, p=1, via `@node-rs/argon2` (prebuilt binaries, so no node-gyp on Windows), stored as PHC strings.
- Accounts: unique email, lowercased and trimmed. Password between 12 and 128 characters (setting this is a prep task). Login failures return the same error whether the email exists or not.

## Axis 2: enforcing the user scope

| | Option | For | Against |
|---|---|---|---|
| 1 | Discipline: every query adds `WHERE user_id = $1` | Simple. | Relies on people never forgetting it, and #6 adds raw SQL for hybrid search. That's exactly how leaks happen. |
| 2 | Scoped data-access layer: repositories built from `CurrentUser` that always inject `user_id` | Hard to forget, easy to test. | Raw SQL (hybrid search) can still escape it. |
| 3 | *Contrarian:* Postgres RLS only, with `SET LOCAL app.user_id` per transaction | Enforced by the DB, covers raw SQL and workers. | Every scoped query has to run in a transaction. Missing the setting fails closed (empty result), which is safe but confusing to debug. The app role must not own the tables. |
| **2+3** | **Scoped layer first, RLS as a backstop** | A leak needs two independent mistakes. Workers get the same protection. | More setup: a separate migration role that owns the tables, and a non-owner, non-superuser app role. |

**Chosen: 2+3.** Retrieval leaks are this product's worst failure (see ideate), and #6 will have raw SQL. The table owner bypasses RLS, so migrations run as `doc_ai_owner` and the app connects as `doc_ai_app` (no `BYPASSRLS`). Cross-user reads return **404** because both layers simply find no row.

Notes for later arcs: the `user_id` filter on an HNSW vector search becomes a post-filter, which affects recall. That's #6's problem and belongs in its brainstorm. Ingest jobs carry `userId` in their payload, and the worker opens a scoped transaction with it.

## A decision this depends on (not made yet)

**Data-access library and migrations: decided, Kysely (ADR 0011).** No ADR covers this, and it has to be settled before prep. Candidates: **Kysely** (typed SQL builder, raw SQL is natural, works with pgvector), **Drizzle** (schema-first, has pgvector column helpers, migration generator), Prisma (pgvector only through `Unsupported`, heavier), **TypeORM 1.x** (`@nestjs/typeorm` 12, maintained by the Nest team; native `vector`/`halfvec` columns; generates migrations from entities; `QueryRunner` holds one connection, so `SET LOCAL` works per runner; but raw `query()` results are untyped, and an injected `Repository` uses the shared pool and skips the RLS setting). Leaning Kysely or Drizzle, since raw-SQL hybrid search matters more than ORM convenience.

## ADRs to write

- **0009** Session-cookie auth with Argon2id (option A). Accepted.
- **0010** Per-user scoping: scoped repositories plus Postgres RLS, and separate owner/app database roles. Accepted.
- **0011** Kysely for data access and migrations. Accepted.

## Punted (to backlog)

Login rate limiting / lockout, password reset by email, email verification, "log out all sessions", account deletion.
