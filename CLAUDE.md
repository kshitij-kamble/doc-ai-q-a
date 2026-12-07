# doc-ai-q-a — AI Document Q&A Platform (RAG)

A retrieval-augmented generation app: users upload PDFs and ask questions, getting streamed answers (Server-Sent Events) with citations that highlight the exact passages in a PDF viewer. Ingestion (parse → chunk → embed) runs asynchronously on BullMQ workers; retrieval is hybrid (keyword + vector) with reranking. Each user's data is isolated, with usage quotas and validated uploads.

**Stack: React + TypeScript (frontend), NestJS (API + BullMQ workers on Redis), PostgreSQL with pgvector, OpenAI API (embeddings + chat).** Record each hard-to-reverse stack choice as an ADR
(`/decision new`) before building on it, then fill in *Commands* below.

## Start of session

Read `docs/STATE.md`: active arcs, open backlog, recent decisions and activity.
It's regenerated automatically; never hand-edit it.

## Commands

_To be filled in once the stack is chosen (install, dev server, test, lint, typecheck, build)._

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
- The GitHub repo is private, but treat issues and docs as shareable: no secrets.
