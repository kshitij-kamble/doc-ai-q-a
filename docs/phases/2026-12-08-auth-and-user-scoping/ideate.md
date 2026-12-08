# Ideate — auth-and-user-scoping

_Entered 2026-12-08._

## Problem

The app will hold people's private PDFs and their questions about them: contracts, papers, internal docs. Right now there is no notion of "who is asking", so the first document table we add would be shared by everyone. A user has to be able to make an account, come back to it, and trust that nobody else can see, search, cite or even confirm the existence of their documents and chats.

## For whom

- **The person uploading:** wants a private workspace with low sign-up friction.
- **Other users (shared infrastructure):** they never see each other's data. Later, quotas (#5) and the OpenAI cost and rate limits depend on knowing which user each request belongs to.
- **Downstream consumers:** ingest workers run outside the request, so each job has to carry the owning user. The SSE answer stream (ADR 0006) is a long-lived request that also has to be authenticated.

## Why now

Retrieval queries for #6 (hybrid search over chunks) are exactly where a missing `user_id` filter would leak other users' passages into answers and citations. Adding scoping after the fact means checking every query again. Doing it first makes "scoped by user" the default shape of every query.

## What success looks like

The acceptance criteria in `docs/acceptance-criteria.md` (b-20261207-001):
1. A user can sign up, log in and log out.
2. A user sees only their own documents and chats.
3. Requesting another user's document or chat by id returns 404, not 403.
4. Every API call without a login returns 401.

Also: a developer writing a new query can't easily forget the scope.

## If we don't

Cross-user leaks through retrieval or citations, which is the worst failure this product can have. A public repo also can't credibly claim isolation without it.

## Out of scope

Password reset by email, OAuth/social login, teams and sharing, admin roles. Quotas are #5. Note: no documents or chats exist yet, so this arc proves scoping on whatever user-owned resource exists, and #6 inherits the pattern.
