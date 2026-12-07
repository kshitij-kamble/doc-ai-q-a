# 0001. React + TypeScript SPA for the frontend

- Status: accepted
- Date: 2026-12-07
- Supersedes: —
- Superseded-by: —

## Context

The UI is a chat with streamed answers next to a PDF viewer that highlights cited
passages. It needs rich client-side state (conversation, active citation, viewer
page/scroll) and a mature PDF rendering option (PDF.js with a text layer).
Alternatives: Next.js (SSR adds little to an authenticated, app-like UI and would
compete with NestJS as a second server), Vue/Svelte (smaller ecosystem for PDF
viewers and highlighting).

## Decision

Build the frontend as a React single-page app in TypeScript, served as static
files and talking to the NestJS API over HTTP and Server-Sent Events. PDF
rendering and highlighting use PDF.js (exact wrapper library chosen in its arc).

## Consequences

- One language (TypeScript) across frontend and backend; API types can be shared.
- No SSR/SEO, which this app does not need.
- Routing, data fetching and build tooling are our choices to make and maintain.
- Reversing means rewriting the UI; the API contract would survive.
