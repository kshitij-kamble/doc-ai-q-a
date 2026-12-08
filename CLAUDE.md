# doc-ai-q-a — AI Document Q&A Platform (RAG)

A retrieval-augmented generation app: users upload PDFs and ask questions, getting streamed answers (Server-Sent Events) with citations that highlight the exact passages in a PDF viewer. Ingestion (parse → chunk → embed) runs asynchronously on BullMQ workers; retrieval is hybrid (keyword + vector) with reranking. Each user's data is isolated, with usage quotas and validated uploads.

**Stack: React + TypeScript (frontend), NestJS (API + BullMQ workers on Redis), PostgreSQL with pgvector, OpenAI API (embeddings + chat).** Record each hard-to-reverse stack choice as an ADR
(`/decision new`) before building on it.

## Start of session

Read `docs/STATE.md`: active arcs, open backlog, recent decisions and activity.
It's regenerated automatically; never hand-edit it.

## Commands

pnpm workspaces monorepo (ADR 0007): `apps/web` (Vite + React), `apps/api` (NestJS API + workers),
`packages/shared` (contracts used by both). Node >= 24, pnpm 10. Run from the repo root.

- Install: `pnpm install`
- Postgres + Redis: `cp .env.example .env && pnpm db:up` (host ports 5433 / 6380), stop with `pnpm db:down`
- Migrate: `pnpm db:migrate` (creates the owner/app roles, then migrates; ADR 0010). Dev reset: `pnpm db:reset`
- Dev servers: `pnpm dev` (web on :5173, API on :3000)
- Test: `pnpm test` (Vitest); API e2e: `pnpm --filter @doc-ai/api test:e2e` (needs `pnpm db:up`; makes throwaway databases)
- Lint/format: `pnpm lint` / `pnpm lint:fix` (Biome, ADR 0008)
- Typecheck: `pnpm typecheck`
- Build: `pnpm build`
- Everything CI runs: `pnpm verify`

Biome's `useImportType` is off in `apps/api`: `import type` on an injected class breaks Nest DI.

## Domain

Project-specific lenses the workflow skills (`/arc`, `/backlog`) apply. Keep
each to a line or two.

- **Who's affected beyond the acting user:** other users only through shared infrastructure (worker queue, quotas, OpenAI rate limits/cost); no data is shared between users. Workers and the SSE stream are downstream consumers of upload/ingest changes.
- **Prior art to study:** ChatPDF, NotebookLM, Perplexity (citation UX); LangChain / LlamaIndex RAG patterns; pgvector + Postgres full-text hybrid search (RRF); Cohere Rerank / cross-encoders; RAGAS for evaluation; PDF.js text layer for highlighting.
- **Typical design axes:** chunk size/overlap and page-aware vs semantic chunking; embedding model and dimensions; hybrid fusion (RRF vs weighted) and rerank depth; answer streaming vs latency to first token; sync vs queued work; cost per question vs accuracy.
- **Prep artifacts that usually apply:** DB schema + migration (documents, chunks with page/bbox offsets, embeddings, usage); ingest job states and retry rules; SSE event shapes (token, citation, done, error); citation → PDF location mapping; eval-set cases and a before/after accuracy number for retrieval changes.
- **Boundaries that bite:** cross-user data leaks (every query scoped by user_id); malicious/oversized/encrypted PDFs; scanned PDFs with no text layer; embedding model changes invalidating stored vectors; OpenAI rate limits, timeouts and cost; worker crashes mid-job; SSE disconnects and proxies buffering streams; hallucinated or misaligned citations.

## Workflow

| Need | Use | Lives in |
|---|---|---|
| Capture an idea, bug, debt, question | `/backlog` | `docs/backlog.md` (mirrored to GitHub Issues when enabled) |
| Drive non-trivial work | `/arc` | `docs/phases/<date>-<topic>/` |
| Record a hard-to-reverse choice | `/decision` | `docs/adr/` |
| Standing "always/never" guidance | `/rules` | `docs/rules/` |
| What's in flight | `/state` | `docs/STATE.md`, `docs/activity.md` |

- Acceptance criteria: `docs/acceptance-criteria.md`. Definition of done: `docs/definition-of-done.md`.
- Skip `/arc` for small work (typos, one-line fixes, small refactors).
- GitHub Issues mirror: **on** (`on` or `off`; see `.claude/skills/backlog/SKILL.md`).

## Conventions

- Branches: `<name>/<type>/<topic>`, e.g. `tobu/feat/<topic>`. PRs target `main`.
- Commits for a backlog item reference its issue (`… (#N)`); the finishing PR says `Closes #N`.
- The GitHub repo is public. Put nothing secret in issues, commits or docs.
