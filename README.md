# doc-ai-q-a — AI Document Q&A Platform (RAG)

Upload PDFs and ask questions about them. Answers stream back over Server-Sent
Events with citations, and the source panel highlights the exact cited passages
in the PDF viewer.

**Stack:** React + TypeScript · NestJS · PostgreSQL + pgvector · BullMQ (Redis) · OpenAI API

## Goals

- Async ingestion pipeline (parse → chunk → embed) on BullMQ workers; target: a
  20-page PDF processed in under 10 seconds.
- Hybrid retrieval (keyword + vector) with reranking, measured against a custom
  evaluation set.
- React chat UI with streamed, cited answers and a PDF viewer that highlights sources.
- Per-user data isolation, usage quotas and secure upload validation.

## Status

Early setup. See [`docs/STATE.md`](docs/STATE.md) for what's in flight and
[`docs/adr/`](docs/adr/) for decisions.

## Getting started

Requires Node 24+, pnpm 10 and Docker.

```sh
pnpm install
cp .env.example .env      # add your OPENAI_API_KEY
pnpm db:up                # Postgres + pgvector on :5433, Redis on :6380
pnpm dev                  # web on http://localhost:5173, API on http://localhost:3000
```

`pnpm verify` runs lint, typecheck, tests and build.

## Project docs

- [Backlog](docs/backlog.md)
- [Acceptance criteria](docs/acceptance-criteria.md)
- [Definition of done](docs/definition-of-done.md)
- [Architecture decisions](docs/adr/)
- [Rules](docs/rules/)

## License

[MIT](LICENSE)

---

Bootstrapped from claude-project-starter.
