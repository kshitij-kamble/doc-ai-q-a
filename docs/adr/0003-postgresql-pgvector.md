# 0003. PostgreSQL with pgvector as the single data store

- Status: accepted
- Date: 2026-12-07
- Supersedes: —
- Superseded-by: —

## Context

We store users, documents, chunks (with page and position data for citations),
embeddings and usage records, and need hybrid search: keyword plus vector, fused
and then reranked. Alternatives: a dedicated vector DB (Pinecone, Qdrant, Weaviate)
alongside Postgres, which means two stores to keep consistent and a second place to
enforce per-user isolation; Elasticsearch/OpenSearch for both sides, which is heavier to run.

## Decision

Use PostgreSQL as the only database. Vectors use the pgvector `vector` type with
an HNSW index; keyword search uses Postgres full-text search (`tsvector` + GIN).
Hybrid results are fused in SQL or the service layer (fusion method decided
in the retrieval arc). Every chunk row carries `user_id` and every query filters on it.

## Consequences

- Chunks, vectors and ownership live in one transaction and one isolation boundary.
- pgvector's HNSW index supports `vector` up to 2,000 dimensions (`halfvec` up to
  4,000), which constrains the embedding size (see ADR 0005).
- Changing the embedding model means re-embedding and reindexing all chunks.
- At very large scale a dedicated vector store may be faster; moving would mean
  migrating vectors and rewriting retrieval queries.
