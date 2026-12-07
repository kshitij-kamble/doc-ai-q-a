# 0002. NestJS for the API and ingestion workers

- Status: accepted
- Date: 2026-12-07
- Supersedes: —
- Superseded-by: —

## Context

The backend serves auth, uploads, document management, chat with SSE streaming,
and runs background ingestion. It must enforce per-user isolation and quotas
consistently on every route. Alternatives: Express/Fastify alone (less structure
for guards, modules and DI), Python/FastAPI (strong ML ecosystem, but a second
language next to a TypeScript frontend).

## Decision

Use NestJS (TypeScript) for the HTTP API and for the BullMQ workers, as one
codebase. Cross-cutting concerns live in Nest primitives: guards for auth,
ownership and quotas; pipes for upload validation; `@Sse()` routes for answer
streaming; `@nestjs/bullmq` processors for jobs.

## Consequences

- Isolation and quota checks can be enforced once, as guards, rather than per handler.
- API and workers share entities, config and the OpenAI client.
- Python-only libraries (some PDF parsers, rerankers) need a Node equivalent or
  a separate service.
- Framework conventions (decorators, DI) are a learning cost; reversing means
  porting the backend, though the DB schema and queue contracts would carry over.
