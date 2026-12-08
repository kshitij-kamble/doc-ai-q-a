# Backlog

Single source of truth for work items. Managed with `/backlog`; hand edits are fine.
Item format, tags and statuses: `.claude/skills/backlog/SKILL.md`.

<!-- Items go below this line, oldest first. -->

## auth-and-user-scoping  <!-- id: b-20261207-001 -->
- **tag:** feature
- **status:** in-progress
- **created:** 2026-12-07
- **linked-phase:** 2026-12-08-auth-and-user-scoping
- **issue:** #2
- **title:** Accounts and per-user data scoping

Sign up and log in. Every query on documents, chunks and chats is filtered by `user_id`. The auth method (sessions vs. JWT) gets its own ADR.

## scanned-pdf-detection  <!-- id: b-20261207-002 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-07
- **linked-phase:**
- **issue:** #3
- **title:** Detect PDFs with no text layer

During ingest, detect PDFs with no extractable text. Mark them as failed with a clear reason instead of indexing an empty document. OCR is a later spike.

## retrieval-eval-set  <!-- id: b-20261207-003 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-07
- **linked-phase:**
- **issue:** #4
- **title:** Retrieval evaluation set and `pnpm eval`

A versioned set of question → expected page/passage cases over a few real PDFs, plus a script that scores retrieval (recall@k, MRR). Answer faithfulness scoring can come later.

## usage-quotas  <!-- id: b-20261207-004 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-07
- **linked-phase:**
- **issue:** #5
- **title:** Per-user upload and question quotas

Limits on uploads (file size, page count, document count) and questions per day. Exact numbers are decided in the arc.

## first-vertical-slice  <!-- id: b-20261207-005 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-07
- **linked-phase:**
- **issue:** #6
- **title:** Upload → ingest → ask → streamed cited answer

The end-to-end path: upload a PDF, ingest it asynchronously (parse → chunk → embed), ask a question, and get a streamed answer with citations that jump to the right page.
