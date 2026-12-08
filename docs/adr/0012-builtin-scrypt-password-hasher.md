# 0012. Use @nestjs/authentication's scrypt PasswordHasher

- Status: accepted
- Date: 2026-12-09
- Supersedes: 0009 (password hashing only)
- Superseded-by: —

## Context

ADR 0009 picked Argon2id through `@node-rs/argon2` before we had read the
installed `@nestjs/authentication` 1.0.0 types. That package ships a
`PasswordHasher`: scrypt with defaults at the OWASP minimum (N=2^17, r=8, p=1),
self-describing hashes with bounded parameters, and `verify(hash, undefined)`,
which checks a dummy hash so login timing doesn't reveal which emails exist.
OWASP lists scrypt as the alternative when Argon2id isn't available, at these
parameters.

## Decision

Hash passwords with the package's `PasswordHasher` at its defaults. Drop
`@node-rs/argon2`. Everything else in ADR 0009 (opaque session cookies stored
as SHA-256 in Postgres, lifetimes, CSRF approach) stands.

## Consequences

- No native dependency, and protection against timing-based user enumeration comes built in.
- Scrypt at N=2^17 uses about 128 MiB per hash, versus 19 MiB for Argon2id at its
  minimum, so concurrent logins use more memory. Login rate limiting (backlog)
  bounds it.
- Raising the cost later works because hashes are self-describing: rehash on next login.
