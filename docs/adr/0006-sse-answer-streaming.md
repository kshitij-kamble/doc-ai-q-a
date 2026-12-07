# 0006. Server-Sent Events for streaming answers

- Status: accepted
- Date: 2026-12-07
- Supersedes: —
- Superseded-by: —

## Context

Answers should appear token by token, and citations should arrive with them so
the source panel can update as the answer streams. Traffic is one-way
(server → client) per question. Alternatives: WebSockets (two-way, but needs
connection management and its own auth handling), polling (high latency, wasteful).

## Decision

Stream answers over Server-Sent Events from NestJS `@Sse()` routes. The stream
sends typed events: `token`, `citation`, `done` and `error` (exact payloads defined in
the chat arc). The question is created with a normal POST; the client then opens
the stream for that answer.

## Consequences

- Plain HTTP: works with existing auth guards, and proxies only need buffering disabled.
- Nest unsubscribes on client disconnect, so the upstream OpenAI stream must be
  cancelled then, to stop paying for unseen tokens.
- Browser `EventSource` can't send custom headers, so auth uses cookies (or a
  fetch-based SSE client).
- Two-way features (e.g. collaborative chat) would need WebSockets later.
