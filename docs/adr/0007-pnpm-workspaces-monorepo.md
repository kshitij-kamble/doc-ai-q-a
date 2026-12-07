# 0007. Monorepo with pnpm workspaces

- Status: accepted
- Date: 2026-12-07
- Supersedes: —
- Superseded-by: —

## Context

The frontend (ADR 0001) and the NestJS API and workers (ADR 0002) are both
TypeScript and share contracts: SSE event shapes (ADR 0006), API request and
response DTOs, ingest job payloads and citation locations. When the two sides
drift apart, citations and streaming break silently. Alternatives: separate
repos (contracts copied or published as a package, so changes need versioned
releases), a single package with no workspace boundaries (frontend and backend
dependencies mixed), npm/Yarn workspaces (would work, but pnpm's strict
`node_modules` catches undeclared dependencies), and Nx/Turborepo on top (not
needed yet at this size).

## Decision

One repository using pnpm workspaces (`pnpm-workspace.yaml`):

- `apps/web`: React + TypeScript SPA
- `apps/api`: NestJS API and the BullMQ worker entry point (same codebase)
- `packages/shared`: types and schemas used by both sides (SSE events, DTOs,
  citation locations), imported as `"@doc-ai/shared": "workspace:*"`

Cross-package tasks run from the root with `pnpm -r` / `pnpm --filter`.

## Consequences

- A change to a contract and both of its consumers can go in one commit and one PR.
- Root scripts run lint, typecheck and tests across all packages in one CI job.
- pnpm becomes a prerequisite for contributors and CI (pin it via `packageManager`).
- If build times grow, Turborepo or Nx can be added without changing the layout.
- Reversing means splitting out repos and publishing `shared` as a versioned package.
