# Implement — auth-and-user-scoping

_Entered 2026-12-09._

## Log

Built to the shape prep set out. No prep decision was reversed. What changed in the details, and why:

- **Validation:** Nest 12 ships `StandardSchemaValidationPipe` (`@Body({ schema })`), so there is no custom `ZodValidationPipe`. Docs: docs.nestjs.com/techniques/validation.
- **JSON only:** the app is created with `{ bodyParser: false }`, and `configureApp()` enables only the JSON parser (Nest also parses urlencoded by default). Shared by `main.ts` and the e2e tests.
- **Migrations:** a static migration provider (`db/migrations/index.ts`) instead of `FileMigrationProvider`, since Node can't import `.ts` files at runtime without a loader. `db:migrate` runs the built `dist/db/migrate.js`. The RLS helper lives in `db/rls.ts` so future migrations reuse it.
- **Role bootstrap** takes an advisory lock, because parallel test databases raced on `CREATE ROLE`.
- **Session store, found by the package's contract suite:**
  - Expired sessions are pruned relative to the new record's `createdAt` (the package's clock), not the host's clock.
  - `getSession` uses a LEFT JOIN on `users`: a session whose user is gone loads with no `extra`, and `validate()` ends it.
  - The contract uses made-up user ids, so its database makes `user_id`/`users.id` text and drops the foreign keys. Store logic is unchanged.
- **`PasswordHasher.verify(password, hash)`:** the argument order is the reverse of what prep wrote. The unit test checks the real order.
- **e2e cookies:** supertest's cookie jar drops `Secure` cookies over plain http, so tests send `Cookie: __Host-sid=…` explicitly (`signedUpAgent`, `sessionCookie`).
- **ADR 0010 enforcement:** a Biome `noRestrictedImports` override on `apps/api/src/**` except `db/` and `auth/` blocks `db/database.constants` (the `KYSELY` token) and `db/migrate` (`connect`). A test import from `documents/` was rejected.
- **Web:** no Testing Library in `apps/web`, so no component test. Instead, the full flow was run by hand through the Vite proxy (curl, browser-style `Origin`): signup → cookie `__Host-sid; HttpOnly; Secure; SameSite=Lax` → me → create/list document → a request from another origin with the cookie → **401** → logout → me **401**. `trustedOrigins` works behind the proxy. The React UI itself wasn't clicked through in a browser.
- **CI:** a `pgvector/pgvector:pg17` service plus database URLs on the e2e step. Job name unchanged, so required checks still match.

Results (2026-12-09): `pnpm verify` clean. e2e 32/32: db 11, session-store contract 9 (including concurrency), auth/AC 12. Unit 2/2.
