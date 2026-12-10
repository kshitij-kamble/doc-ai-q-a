# 0013. Deploy everything on Vercel; Vercel Workflows replace BullMQ

- Status: accepted
- Date: 2026-12-09
- Supersedes: 0004
- Superseded-by: —

## Context

The project needs a public URL early, so that features go live one at a time
as they merge. The owner wants one platform for the whole deployment.
Vercel's docs (functions limitations, NestJS framework page, Workflows,
Queues, Blob client upload, Marketplace Postgres/Redis) set the constraints:

- NestJS runs as a single Vercel Function (Fluid compute). On Hobby, a request,
  streamed response included, is cut at 300 s; request bodies cap at 4.5 MB.
- Functions are per invocation, so a long-lived BullMQ consumer (ADR 0004)
  cannot run on Vercel.
- Vercel Workflows give durable, retried steps and are on all plans (Hobby:
  50k events/month). NestJS support is in beta. Vercel Queues (beta) are the
  lower-level primitive.
- Vercel Blob client uploads go browser → Blob, bypassing the 4.5 MB limit.
- Vercel Postgres is gone; Marketplace Neon supports pgvector and lets the
  owner role create login roles, so ADR 0010's roles and RLS still work.

Alternatives: web on Vercel with API and worker in an always-on container
(Railway/Render/Fly) keeps ADR 0004 and has no duration limits, but spreads
the deployment over two or three platforms; NestJS entirely on a container
host loses Vercel's per-PR previews for the web app.

## Decision

- Two Vercel projects from this repo: `apps/web` (static Vite build) and
  `apps/api` (NestJS as a Vercel Function).
- The web project rewrites `/api/*` to the API project, so the browser sees
  one origin and the session cookie and CSRF origin check (ADR 0009) work
  unchanged.
- Postgres is Neon from the Vercel Marketplace. Migrations run as Neon's owner
  role through `pnpm db:migrate`, which creates the owner/app roles (ADR 0010).
- Ingestion (not built yet) runs as Vercel Workflows steps, not BullMQ;
  PDFs upload straight to Vercel Blob. Redis is dropped unless a later need
  (rate limits) brings back Upstash.

## Consequences

- Every merge to `main` deploys; unchanged projects are skipped.
- Ingestion steps must each finish within 300 s and stay idempotent (a
  retried step must not duplicate chunks), as ADR 0004 required.
- SSE answers must finish within 300 s.
- The ingestion arc depends on Workflows' NestJS beta; if it proves unusable,
  fall back to Vercel Queues or reopen the container-host option.
- Reversing means a container host for the API and a queue there; the web
  project and Neon stay.
