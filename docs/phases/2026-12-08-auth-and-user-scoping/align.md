# Align — auth-and-user-scoping

_Entered 2026-12-09._

Prep was read against ideate, brainstorm, ADRs 0009–0012, the acceptance criteria for b-20261207-001, the definition of done, and *Boundaries that bite*.

## Brainstorm → prep coverage

| Brainstorm "how" | Where it lands in prep | |
|---|---|---|
| Opaque session cookie, SHA-256 stored, 7d idle / 30d absolute | `KyselySessionStore`, `auth.module` options | ok |
| New session on each login, logout deletes it | `SignInService.signIn` / `signOut`, e2e cookie-replay test | ok |
| CSRF: `SameSite=Lax` + JSON-only mutating routes | `SameSite=Lax` default. Cross-origin mutating requests are anonymous through `trustedOrigins`. JSON-only is **missing** | patch 1 |
| Normalised email, 12–128 character password, identical login error | shared zod, `auth.service`, e2e | ok |
| Scoped layer + RLS + owner/app roles | `ScopedDb`, migration policy, bootstrap, db tests | ok, patch 2 |
| Workers carry `userId` | `ScopedDb.run(userId)` doesn't depend on HTTP, so it's ready for workers | ok |
| Punted items | go to the backlog in reconcile | ok |

## Acceptance criteria → prep

| AC | Home | |
|---|---|---|
| 1 Sign up, log in, log out | auth routes + e2e | ok |
| 2 Sees only own documents **and chats** | documents ✓ · **no chats in prep** | **open question A** |
| 3 Another user's document **or chat** by id → 404 | documents ✓ · **chats ✗** | **open question A** |
| 4 No login → 401 everywhere | global guard + runtime route-enumeration e2e | ok |

## Definition of done (item section)

- Auth-method ADR accepted: 0009 ✓
- "Passwords hashed with argon2 or bcrypt": **conflicts with proposed ADR 0012 (scrypt)**. **Open question B.**
- "Scoping enforced in one place, not per handler": `ScopedDb` + RLS ✓

## Boundaries that bite

- Cross-user leaks: covered by two layers plus tests. **But** `getSession` joins `users` to fill `extra`, which reaches `@CurrentUser()`. It must select only `id, email`, never `password_hash`. → patch 3
- Postgres 15+: the `public` schema no longer grants `CREATE` to every role, so `doc_ai_owner` can't create tables unless the bootstrap grants it. → patch 2
- `db:reset` as owner can't drop the `public` schema it doesn't own. → patch 2
- Connections held during long work: recorded in ADR 0010. Nothing long-running exists in this arc.
- SSE, workers, OpenAI: no surface in this arc.

## Patches applied to prep

1. **JSON-only:** state that Express's JSON parser only parses `application/json`. Any other content type gives an empty body, which zod rejects with 400. `logout` has no body and is covered by the package's origin check. Add an e2e test: `POST /api/documents` sent as form data → 400.
2. **Bootstrap:** `GRANT USAGE, CREATE ON SCHEMA public TO doc_ai_owner`, `GRANT USAGE ON SCHEMA public TO doc_ai_app`. `db:reset` runs as admin: drop the owner's objects, then migrate.
3. **`getSession` join** selects `users.id, users.email` only. Test: the `@CurrentUser()` object has exactly `{ id, email }`.
4. **Validation pipe:** check the Nest 12 docs for built-in Standard Schema / zod support before writing `ZodValidationPipe`.

## Open questions (user)

- **A: chats.** No chats table exists, yet AC 2/3 and the universal "every AC met" gate name chats.
- **B: hashing.** The DoD gate names argon2/bcrypt, and proposed ADR 0012 uses scrypt.

## Resolutions (2026-12-09)

- **A:** add a bare `chats` table now, using the same pattern as documents (RLS policy, routes, cross-user tests). #6 extends it. Prep is patched: migration, schema, routes, boundaries, tests. A db test now checks that every `user_id` table has RLS and a policy.
- **B:** scrypt. ADR 0012 accepted, ADR 0009 marked superseded for hashing only, the DoD gate now reads "Argon2id, scrypt or bcrypt at OWASP parameters", and `@node-rs/argon2` is removed.

## Verdict

**Green light.** Every brainstorm "how" and every acceptance criterion now has a home in prep.
