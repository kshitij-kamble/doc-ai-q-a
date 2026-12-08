# Reconcile — auth-and-user-scoping

_Entered 2026-12-09._

## Followed the plan

- **Ideate's success criteria:** all four ACs are met, with tests. The "hard to forget the scope" goal is met by `ScopedDb` + RLS + a Biome import rule + a db test that fails if any `user_id` table lacks a policy.
- **Brainstorm choices shipped as decided:** opaque session cookies in Postgres (A), scoped access plus RLS with owner/app roles (2+3), Kysely.
- **Prep's shape held:** module layout, contracts, migration and test list match. The only test-list change was moving the web component test to the backlog.

## Diverged (all recorded in implement.md or align.md)

| Divergence | Justified? |
|---|---|
| Argon2id → the package's scrypt `PasswordHasher` | Yes. Found in prep from the installed types, ADR 0012 accepted, DoD gate amended. |
| Bare `chats` table added | Yes. Align found that AC 2/3 name chats (your decision). |
| No custom zod pipe; Nest 12's `StandardSchemaValidationPipe` | Yes. Less code, documented in the Nest docs. |
| Static migration provider; `db:migrate` runs from `dist` | Yes. Node can't import `.ts` files at runtime without a loader. |
| Session-store fixes (prune by the package's clock, LEFT JOIN users) | Yes. Real bugs caught by the package's contract suite. |
| Web component test replaced by a manual check through the proxy | Partly. Tracked as tech-debt. |

## Learned

- **Postgres:** a custom setting reads back as `''`, not NULL, on a pooled connection that set it earlier. RLS policies need `nullif(…, '')`. That is now inside `userOwned()`.
- **Postgres 15+:** the `public` schema needs an explicit `GRANT CREATE` for a non-superuser migration role.
- **Testing:** run a library's own conformance suite when it ships one. `authenticationStoreContract` found two bugs that the handwritten tests missed.
- **Testing:** supertest's agent drops `Secure` cookies over plain http, so tests send the cookie header explicitly.

## New entries

- **Rule:** `docs/rules/user-owned-tables.md` (must). RLS plus `ScopedDb` on every user-owned table, and a 404 test per endpoint.
- **ADR:** 0012 (already accepted during the arc). No further ADR needed.
- **Backlog** (issues #9–#14): login-rate-limiting, password-reset, email-verification, sign-out-everywhere, account-deletion, web-component-tests (tech-debt).

## Definition of done: b-20261207-001

| Gate | Status |
|---|---|
| Every AC met | ✓ e2e: AC1 ×7, AC2/AC3 ×3 per resource, AC4 runtime route sweep |
| Tests exist and pass; build/lint/typecheck clean | ✓ locally (`pnpm verify`, e2e 32/32). **CI on the PR still to run.** |
| Reconcile filled; punted work in the backlog | ✓ |
| Every new query/endpoint scoped by user, with a cross-user test | ✓ |
| Retrieval eval / ingest end-to-end | n/a (no retrieval or ingest changes) |
| No secrets; new config in `.env.example` | ✓ only dev/CI throwaway passwords, documented as such |
| Auth-method ADR accepted | ✓ 0009 |
| Passwords hashed at OWASP parameters | ✓ scrypt N=2^17, r=8, p=1 (ADR 0012) |
| Scoping in one place | ✓ `ScopedDb` + RLS |

**Verdict:** done, except for one open gate: CI green on the PR. `/backlog done b-20261207-001` follows once the PR is merged.
