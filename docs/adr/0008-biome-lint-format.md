# 0008. Biome for linting and formatting

- Status: accepted
- Date: 2026-12-07
- Supersedes: —
- Superseded-by: —

## Context

The monorepo (ADR 0007) needs one linter and formatter for the React app, the
NestJS backend and the shared package. Alternatives: ESLint + Prettier (largest
rule and plugin ecosystem, including type-aware rules via typescript-eslint, but
two tools, several configs and slower runs), or Prettier alone (no linting).
Biome is a single fast tool that does both, and its configs resolve per
directory, so one root `biome.json` covers the monorepo. Nested configs can
`"extends": "//"` when a package needs its own overrides.

## Decision

Use Biome (v2) for linting, formatting and import sorting across the repo, with
a single root `biome.json` that uses the recommended rules. `pnpm lint` runs
`biome check`, and CI runs `biome ci`. Type checking stays with `tsc`.

## Consequences

- One dependency and one config instead of ESLint, Prettier and their plugins.
- Fast enough to run on every save and in pre-commit.
- Biome's rules don't fully match the ESLint plugin ecosystem. If we need a
  rule Biome lacks, we accept the gap or add ESLint narrowly for that rule.
- NestJS needs two settings: `unsafeParameterDecoratorsEnabled` for parameter
  decorators, and `style/useImportType` turned off in `apps/api`, because its
  auto-fix turns injected classes into type-only imports and breaks DI.
- Reversing is cheap: swap in ESLint + Prettier and reformat once.
