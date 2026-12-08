# 0009. Session-cookie authentication with Argon2id passwords

- Status: accepted
- Date: 2026-12-09
- Supersedes: —
- Superseded-by: 0012 (password hashing only; the rest stands)

## Context

Users need accounts (backlog b-20261207-001). Answers stream over Server-Sent
Events (ADR 0006), and the browser `EventSource` cannot send custom headers such
as `Authorization` (MDN): its only option is `withCredentials`. Alternatives
considered (arc `2026-12-08-auth-and-user-scoping`, brainstorm):
- JWT bearer access token + refresh cookie: needs a fetch-based SSE client or a
  token in the URL (which ends up in logs), and revocation needs a denylist anyway.
- JWT inside an HttpOnly cookie: no easy revocation, still needs CSRF care, and
  being stateless gains nothing with a single API and database.
- Hosted auth (Clerk, Auth0, Supabase Auth): vendor lock-in and cost, the public
  repo would need keys to run, and SSE has the bearer-token problem again.

## Decision

Opaque server-side sessions stored in Postgres, sent as a cookie.

- Token: 32 bytes from a CSPRNG, base64url in the cookie. The `sessions` table
  stores only `sha256(token)` (OWASP Session Management allows a fast hash for this).
- Cookie: `HttpOnly; Secure; SameSite=Lax; Path=/`, named with the `__Host-` prefix
  in production. Dev stays same-origin through the Vite proxy.
- Each login creates a new session (regenerate on login). Logout deletes it.
  Lifetime is 7 days idle and 30 days absolute.
- CSRF: `SameSite=Lax`, and mutating routes accept only `application/json`. No
  CSRF token for now.
- Passwords: Argon2id with m=19456 KiB, t=2, p=1 (the OWASP minimum) via
  `@node-rs/argon2`, stored as PHC strings so the parameters can be raised later.
  Login failures return the same error whether or not the email exists.
- NestJS: `@nestjs/authentication` with `SessionCookieProvider`, registered as a
  global guard that denies by default (401). Open routes are marked `@Public()`,
  and the user is read with `@CurrentUser()`.

## Consequences

- `EventSource` works with no extra client code, and revoking a session is one row delete.
- Every authenticated request does one indexed lookup on `sessions`.
- API clients that aren't browsers need a bearer provider later. The package
  supports adding one next to the cookie provider.
- Cross-origin hosting (web and API on different sites) would need
  `SameSite=None`, CORS credentials and a real CSRF defence.
- Not built yet (backlog): login rate limiting, password reset, email
  verification, "log out everywhere".
