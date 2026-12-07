# 0005. OpenAI API for embeddings and answer generation

- Status: accepted
- Date: 2026-12-07
- Supersedes: —
- Superseded-by: —

## Context

We need an embedding model for chunks and queries, and a chat model that
streams answers grounded in retrieved passages with citations. Alternatives:
Anthropic Claude for generation (would still need a separate embeddings provider),
self-hosted open models (no per-token cost, but GPU hosting and ops), Cohere
(strong embeddings and rerank, smaller chat ecosystem).

## Decision

Use the OpenAI API for both. Embeddings use `text-embedding-3-small` at its
default 1,536 dimensions, which fits pgvector's 2,000-dimension HNSW limit
(ADR 0003). The chat model is set in config, not hard-coded, and is called with
streaming enabled. All OpenAI calls go through one client module that records
token usage per user, which feeds the quotas.

## Consequences

- One vendor, one SDK, one key to manage.
- Per-token cost and rate limits must be budgeted and enforced per user.
- Document text is sent to a third party; this has to be stated to users.
- Switching the chat model is a config change. Switching the embedding model
  means re-embedding every chunk, so it needs its own ADR and a migration.
