# Backlog

Single source of truth for work items. Managed with `/backlog`; hand edits are fine.
Item format, tags and statuses: `.claude/skills/backlog/SKILL.md`.

<!-- Items go below this line, oldest first. -->

## auth-and-user-scoping  <!-- id: b-20261207-001 -->
- **tag:** feature
- **status:** done — session-cookie auth + ScopedDb/RLS scoping shipped in #15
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

## login-rate-limiting  <!-- id: b-20261209-001 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-09
- **linked-phase:**
- **issue:** #9
- **title:** Rate-limit login and signup

Limit login and signup attempts per IP and per email, so passwords can't be brute-forced and scrypt's ~128 MiB per hash can't be used to exhaust memory (ADR 0012).

## password-reset  <!-- id: b-20261209-002 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-09
- **linked-phase:**
- **issue:** #10
- **title:** Password reset by email

Users who forget their password can reset it through an emailed link. @nestjs/authentication ships PasswordResetService and needs an email-token store plus a mail sender.

## email-verification  <!-- id: b-20261209-003 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-09
- **linked-phase:**
- **issue:** #11
- **title:** Verify email addresses

Confirm that the user owns their email before it's used for resets or notifications (EmailVerificationService in @nestjs/authentication).

## sign-out-everywhere  <!-- id: b-20261209-004 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-09
- **linked-phase:**
- **issue:** #12
- **title:** Sessions list and sign out everywhere

Show the user their active sessions (device, last active) and let them end one or all. The store already implements listUserSessions/deleteUserSessions.

## account-deletion  <!-- id: b-20261209-005 -->
- **tag:** feature
- **status:** open
- **created:** 2026-12-09
- **linked-phase:**
- **issue:** #13
- **title:** Delete account and all its data

A user can delete their account. Documents, chunks, chats and sessions go with it (cascades), and so do stored PDF files once uploads exist.

## web-component-tests  <!-- id: b-20261209-006 -->
- **tag:** tech-debt
- **status:** open
- **created:** 2026-12-09
- **linked-phase:**
- **issue:** #14
- **title:** Component tests for the web app

apps/web has no Testing Library setup, so the auth UI was only checked manually (through the proxy with curl). Add Vitest + Testing Library + jsdom and cover the signed-out and signed-in views.
