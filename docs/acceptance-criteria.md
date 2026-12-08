# Acceptance criteria

One section per backlog item: `## <id> — <slug>`, then numbered "User can…" outcomes.
`/arc align` checks every criterion has a home in prep.

Tag a line `@undefined` to record behaviour that is **deliberately unspecified**
(e.g. "what happens when two requests update the same record at once @undefined").
It documents the gap; it is never a criterion and must not be built to.

When a change affects anyone besides the acting user (see *Domain* in
`CLAUDE.md`), include what they see too.

<!-- Per-item sections go below this line. -->

## b-20261207-001 — auth-and-user-scoping

1. User can sign up, log in and log out.
2. User sees only their own documents and chats.
3. Requesting another user's document or chat by id returns 404.
4. Every API call without a login returns 401.

## b-20261207-002 — scanned-pdf-detection

1. User uploading a scanned PDF sees "No selectable text found. Scanned PDFs aren't supported yet."
2. No embeddings are created and no OpenAI cost is incurred for that file.
3. Partly scanned PDFs (some pages with text, some without) @undefined

## b-20261207-003 — retrieval-eval-set

1. Developer can run `pnpm eval` and get recall@5 and MRR per PDF and overall.
2. Results are written to a file so before/after runs can be compared.

## b-20261207-004 — usage-quotas

1. User sees their remaining quota.
2. Going over it gives a clear error, with no job queued and no OpenAI call.
3. One user hitting a limit doesn't slow down or block anyone else's ingest or answers.

## b-20261207-005 — first-vertical-slice

1. User can upload a PDF and watch its status go queued → processing → ready.
2. User can ask a question and see the answer stream in token by token.
3. Each answer shows citations, and clicking one opens the PDF at the cited page with the passage highlighted.
4. If the stream drops, the user sees an error and can retry.

## b-20261209-001 — login-rate-limiting

1. Repeated failed logins for one email or from one IP get 429 with a retry time.
2. A legitimate user on another IP is not locked out by someone else's failures.

## b-20261209-002 — password-reset

1. User can request a reset link, and the response doesn't reveal whether the email exists.
2. The link works once, expires, and signs out the user's other sessions.

## b-20261209-003 — email-verification

1. User receives a verification link after signup and can verify with it.
2. Unverified accounts are marked as such.

## b-20261209-004 — sign-out-everywhere

1. User sees their active sessions.
2. User can end one session or all of them, and the ended cookies stop working.

## b-20261209-005 — account-deletion

1. User can delete their account after re-entering their password.
2. None of their rows or files remain afterwards.
