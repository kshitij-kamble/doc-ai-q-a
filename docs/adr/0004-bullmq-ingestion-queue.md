# 0004. BullMQ on Redis for asynchronous ingestion

- Status: superseded
- Date: 2026-12-09
- Supersedes: —
- Superseded-by: 0013

## Context

Parsing, chunking and embedding a PDF takes seconds and calls an external API
that can rate-limit or fail. It must not block the upload request, must survive
worker crashes, and should report progress to the UI. The target is under 10
seconds for a 20-page PDF. Alternatives: in-process async (lost on restart),
a Postgres-backed queue such as pg-boss (one fewer service, but less mature retry
and concurrency tooling), a cloud queue such as SQS (ties us to one cloud early).

## Decision

Run ingestion as BullMQ jobs on Redis, consumed by NestJS processors via
`@nestjs/bullmq` (Bull is in maintenance mode; BullMQ is the maintained successor).
Jobs use retries with backoff, and document status (`queued → processing → ready | failed`)
is persisted in Postgres so the UI does not depend on Redis state.

## Consequences

- Uploads return immediately; workers can scale separately from the API.
- Built-in retries, concurrency limits and rate limiting fit OpenAI's quotas.
- Redis becomes required infrastructure (locally and in deployment).
- Jobs must be idempotent: a retried job must not duplicate chunks.
