# Prep — auth-and-user-scoping

_Entered 2026-12-09._

Decisions: ADR 0009 (session cookies), 0010 (scoped access + RLS), 0011 (Kysely), and 0012 if accepted (use the package's built-in scrypt hasher instead of Argon2id).

## What the installed packages actually expose (read from the `.d.ts` files)

- `@nestjs/authentication` 1.0.0. `@nestjs/websockets` and `@nestjs/microservices` are optional peers, so neither is needed.
  - **Session store contract** `SessionStore`: `getSession(id)`, `createSession(record)`, `touchSession(id, lastActiveAt)` (conditional, forward-only `UPDATE`), `deleteSession(id) → boolean` (a single statement, using its row count), `listUserSessions(userId)`, `deleteUserSessions(userId)`. It's registered with `AuthenticationStorage.registerSource({ sessions })`. Without a registered store the default is in-memory, and in production the app refuses to start unless `allowInMemoryStorage` is set.
  - **`SessionRecord`:** `id` is the SHA-256 of the cookie token; the token itself is never stored. Also `userId`, `createdAt`, `expiresAt` (absolute), `lastActiveAt`, `mfa?`, `metadata?`, and `extra?`. `extra` is whatever `getSession` joined (the user), it's never stored, and it's passed to `validate()`.
  - **Session options:** `absoluteTtl`, `idleTtl`, `touchInterval`, `cookie` (`secure` defaults to true and works on `localhost`; `sameSite` defaults to `lax`; `path` to `/`), `trustedOrigins`, `metadata(request)`. The cookie is `__Host-sid`, holding a 256-bit token.
  - **`PasswordHasher`:** scrypt with defaults at the OWASP minimum (N=2^17, r=8, p=1). `verify(hash, undefined)` checks a dummy hash, so response time doesn't reveal whether an email exists.
  - `SignInService.signIn(userId, { method: 'password' })` sets the cookie. `signOut()` clears it and returns false if there was no session.
  - Testing: `authenticationStoreContract(factory)` from `@nestjs/authentication/testing` runs the package's own checks against our store.
- `kysely` 0.29, `pg`. A `Transaction` is a `Kysely` subclass, and "any query started through the transaction object is executed inside the transaction".
- Postgres: `set_config('app.user_id', $1, true)` is local to the transaction and accepts a bound parameter (`SET LOCAL` doesn't). `current_setting('app.user_id', true)` returns NULL if the setting was never set, **but returns `''` on a pooled connection where it was set before**. So policies use `nullif(…, '')::uuid`.

## Database

### Roles (bootstrap, run as superuser, idempotent)

| Role | Login | Owns | Notes |
|---|---|---|---|
| `docai` (existing) | yes | the database | superuser from docker-compose. Used only by `db:migrate` to bootstrap roles. |
| `doc_ai_owner` | yes | every table | runs migrations. Not a superuser. |
| `doc_ai_app` | yes | nothing | used by the API and workers. `NOSUPERUSER NOBYPASSRLS`. Gets DML grants only. |

`GRANT USAGE, CREATE ON SCHEMA public TO doc_ai_owner; GRANT USAGE ON SCHEMA public TO doc_ai_app` (Postgres 15+ no longer lets every role create in `public`).

`ALTER DEFAULT PRIVILEGES FOR ROLE doc_ai_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO doc_ai_app`.

### Migration `2026_12_09_001_auth_and_scoping` (Kysely `Migrator`, as `doc_ai_owner`)

```sql
create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,          -- stored normalised: trim + lowercase
  password_hash text not null,                 -- PasswordHasher output, self-describing
  created_at    timestamptz not null default now()
);
-- no RLS: read and written only by the auth module (ADR 0010)

create table sessions (
  id             text primary key,             -- sha256(token), from the package
  user_id        uuid not null references users(id) on delete cascade,
  created_at     timestamptz not null,
  expires_at     timestamptz not null,
  last_active_at timestamptz not null,
  mfa            jsonb,
  metadata       jsonb
);
create index sessions_user_id_idx on sessions(user_id);
create index sessions_expires_at_idx on sessions(expires_at);
-- no RLS: owned by the auth module

create table documents (                       -- bare user-owned table; #6 adds the file, status, etc.
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  title      text not null check (length(title) between 1 and 200),
  created_at timestamptz not null default now()
);
create index documents_user_id_idx on documents(user_id, created_at desc);
alter table documents enable row level security;
create policy documents_owner on documents
  using      (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
```

`down` drops all four tables in reverse order. Roles are left alone; the bootstrap owns them.

```sql
create table chats (                           -- bare user-owned table (align, question A); #6 adds document link and messages
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  title      text not null check (length(title) between 1 and 200),
  created_at timestamptz not null default now()
);
create index chats_user_id_idx on chats(user_id, created_at desc);
alter table chats enable row level security;
create policy chats_owner on chats
  using      (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
```

Every future user-owned table (`chunks`, `messages`, `usage`) follows the `documents` pattern: `user_id` not null, the owner policy, and the scoping tests below.

### `Database` interface (`apps/api/src/db/schema.ts`)

Hand-written `UsersTable`, `SessionsTable`, `DocumentsTable` and `ChatsTable` (with Kysely `Generated<>` for defaults), plus `Database = { users; sessions; documents; chats }`.

## Environment (`.env.example`)

```
DATABASE_ADMIN_URL=postgres://docai:docai@localhost:5433/docai        # bootstrap only
DATABASE_OWNER_URL=postgres://doc_ai_owner:doc_ai_owner@localhost:5433/docai
DATABASE_URL=postgres://doc_ai_app:doc_ai_app@localhost:5433/docai     # API and workers
WEB_ORIGIN=http://localhost:5173                                       # trustedOrigins
```

Dev passwords only. Production sets real ones, and the bootstrap reads them from the URLs.

## Scripts

- `pnpm db:migrate`: `apps/api/src/db/migrate.ts`. It (1) bootstraps roles as admin, then (2) runs `migrateToLatest()` as owner. It exits non-zero on any error.
- `pnpm db:reset` (dev only): as admin, `DROP OWNED BY doc_ai_owner CASCADE`, then migrate.

## API contracts (global prefix `/api`, from `API_PREFIX` in shared)

Request bodies are validated with **zod** schemas in `packages/shared`, used by both the web and the API through a small `ZodValidationPipe`. Errors use Nest's default `{ statusCode, message, error }`.

| Route | Auth | Body | Success | Errors |
|---|---|---|---|---|
| `GET /api/health` | `@Public()` | — | 200 `{ ok: true }` | — |
| `POST /api/auth/signup` | `@Public()` | `{ email, password }` | 201 `{ user }` + `Set-Cookie` (signed in) | 400 invalid · 409 `email_taken` |
| `POST /api/auth/login` | `@Public()` | `{ email, password }` | 200 `{ user }` + `Set-Cookie` | 400 invalid · 401 `invalid_credentials` (same for unknown email and wrong password) |
| `POST /api/auth/logout` | required | — | 204, cookie cleared | 401 |
| `GET /api/auth/me` | required | — | 200 `{ user }` | 401 |
| `GET /api/documents` | required | — | 200 `{ documents: Document[] }`, newest first | 401 |
| `POST /api/documents` | required | `{ title }` | 201 `{ document }` | 400 · 401 |
| `GET /api/documents/:id` | required | — | 200 `{ document }` | 401 · **404** (another user's id, a missing id, or a malformed uuid) |
| `GET /api/chats` | required | — | 200 `{ chats: Chat[] }`, newest first | 401 |
| `POST /api/chats` | required | `{ title }` | 201 `{ chat }` | 400 · 401 |
| `GET /api/chats/:id` | required | — | 200 `{ chat }` | 401 · **404** (same rules as documents) |

- `User = { id, email }` and `Document = { id, title, createdAt }`, in shared, with no `user_id` exposed.
- **JSON-only (CSRF, ADR 0009):** Express's JSON parser only parses `application/json`. Any other content type gives an empty body, which zod rejects with 400. `logout` has no body and is covered by the package's origin check (`trustedOrigins`).
- Validation: email up to 254 characters and a valid format. Password 12–128 characters. Title 1–200 characters after trimming.
- `POST /api/documents` and `POST /api/chats` are temporary scaffolding to exercise scoping. #6 replaces them with upload and with the question flow.
- `Chat = { id, title, createdAt }`.
- Signup returning 409 does reveal that an email is registered. That's accepted here, since it's the norm for sign-up forms.

## Boundaries

```
packages/shared/src/
  auth.ts            zod: signupSchema, loginSchema; types User
  documents.ts       zod: createDocumentSchema; type Document
  chats.ts           zod: createChatSchema; type Chat
apps/api/src/
  main.ts            setGlobalPrefix(API_PREFIX)
  db/
    schema.ts        Database interface
    database.module.ts   KYSELY provider (pg Pool on DATABASE_URL); only db/ and auth/ may import it
    scoped-db.ts     ScopedDb.run(userId, trx => …): transaction + set_config, the ONLY way feature code reaches the db
    migrations/      2026_12_09_001_auth_and_scoping.ts
    migrate.ts       bootstrap roles + Migrator
  auth/
    auth.module.ts   AuthenticationModule.forRoot({ session: { absoluteTtl: '30d', idleTtl: '7d', trustedOrigins: [WEB_ORIGIN] } })
    kysely-session.store.ts   implements SessionStore; getSession joins users → extra = { id, email } ONLY (never password_hash)
    user-session.provider.ts  extends SessionCookieProvider; validate() → session.extra ?? null
    users.repository.ts       unscoped, auth module only: findByEmail, insert
    auth.service.ts           signup / login (normalise email, PasswordHasher, SignInService)
    auth.controller.ts        routes above
  documents/
    documents.module.ts, documents.controller.ts, documents.service.ts
                              every method takes the CurrentUser and goes through ScopedDb.run, plus an explicit where user_id
  chats/
    chats.module.ts, chats.controller.ts, chats.service.ts   same pattern as documents
  common/zod-validation.pipe.ts   (check Nest 12 docs for built-in Standard Schema support first)
apps/web/src/
  api.ts             fetch wrapper (same-origin, JSON, throws on !ok)
  App.tsx            me() → signed-out view (login/signup forms) | signed-in view (email, logout, document list + create form, chat list + create form)
apps/web/vite.config.ts      server.proxy['/api'] → http://localhost:3000
```

**Enforcing ADR 0010 in the build:** Biome `noRestrictedImports` forbids importing `db/database.module` (the raw Kysely instance) from anywhere except `db/` and `auth/`. _Check the rule's options in the Biome docs during implement._

## Test stubs

Integration and e2e tests need Postgres. Each run creates a throwaway database through `DATABASE_ADMIN_URL`, migrates it, and drops it afterwards. CI adds a `pgvector/pgvector:pg17` service container to the existing e2e step.

**db (integration, `apps/api/test/db.e2e-spec.ts`)**
- [ ] migrations apply to an empty database, `down` reverts them, and they re-apply cleanly
- [ ] `doc_ai_app` is not a superuser, has no BYPASSRLS, and owns no table
- [ ] with no `app.user_id` set, selecting from `documents` and from `chats` returns 0 rows, even when rows exist
- [ ] every table with a `user_id` column has RLS enabled and an owner policy (queried from `pg_class` / `pg_policies`, so new tables are covered automatically)
- [ ] inserting with a different `user_id` than the setting is rejected by WITH CHECK
- [ ] `ScopedDb.run(A)` sees only A's rows, both through the builder and through `` sql`…`.execute(trx) `` (proves raw SQL runs on the transaction's connection)
- [ ] after `run()` the setting doesn't carry over: the next checkout from the same pool sees `''`, which matches nothing and doesn't error

**session store (`apps/api/test/session-store.e2e-spec.ts`)**
- [ ] `authenticationStoreContract(() => ({ sessions: new KyselySessionStore(db) }))`: every case passes

**auth unit (`auth.service.spec.ts`)**
- [ ] email normalisation (`" A@B.com "` → `"a@b.com"`)
- [ ] login with an unknown email still calls `PasswordHasher.verify(undefined, …)`

**e2e (`apps/api/test/auth.e2e-spec.ts`, supertest, one agent per user to hold cookies)**
- [ ] AC1: signup → 201 + cookie, `me` → 200, logout → 204, `me` → 401. Login → 200. Wrong password and unknown email → identical 401 bodies.
- [ ] AC1: duplicate signup → 409. Invalid email or short password → 400.
- [ ] AC2: A creates 2 documents and 2 chats, B creates 1 of each. Each user's lists contain exactly their own.
- [ ] AC3: B requesting A's document id or chat id → 404, a random uuid → 404, `not-a-uuid` → 404, with identical bodies.
- [ ] AC4: **every route not marked `@Public()` returns 401 without a cookie.** The list of routes comes from Nest's router at runtime, not a hand-kept list, so new routes are covered automatically.
- [ ] logout → the old cookie value replayed → 401 (the session is really gone)
- [ ] `POST /api/documents` sent as `application/x-www-form-urlencoded` → 400
- [ ] the `@CurrentUser()` object is exactly `{ id, email }`

**web:** a component test that the signed-out view renders the forms and the signed-in view renders the email and the list (Vitest + Testing Library, if the web app already has it; otherwise kept to a manual check).

## Feature flags

None. Nothing ships yet.

## Verify during implement

- `trustedOrigins` behind the Vite proxy: the browser sends `Origin: http://localhost:5173` while the API sees `Host: localhost:3000`.
- Biome `noRestrictedImports` options.
- How the e2e test lists routes (Nest `DiscoveryService` plus `MetadataScanner`, or reading the HTTP adapter's router).
