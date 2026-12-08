# Definition of done

`/backlog done <id>` and `/arc reconcile` check the universal gates below **plus**
the item's own section. An unmet gate blocks `done`.

## Universal gates

- [ ] Every acceptance criterion for the item is met (`docs/acceptance-criteria.md`).
- [ ] Tests for the change exist and pass; build, lint and typecheck are clean.
- [ ] Linked arc's `reconcile.md` is filled in; punted work is in the backlog.
- [ ] Every new query or endpoint touching user data is scoped by user and has a test proving another user can't read it.
- [ ] Retrieval, chunking or prompt changes are run against the eval set, with the before/after score noted.
- [ ] Ingest changes are verified end to end with a real multi-page PDF (job reaches `ready`, citations resolve to the right page).
- [ ] No secrets or API keys in code, logs or fixtures; new config is in `.env.example`.

<!-- Per-item sections go below this line: ## <id> — <slug>  (`<tag>`) -->

## b-20261207-001 — auth-and-user-scoping  (`feature`)

- [ ] Auth-method ADR accepted.
- [ ] Passwords hashed with Argon2id, scrypt or bcrypt at OWASP parameters (ADR 0012: scrypt).
- [ ] Scoping enforced in one place (a guard or repository layer), not per handler.

## b-20261207-002 — scanned-pdf-detection  (`feature`)

- [ ] A scanned-PDF fixture in the ingest tests.

## b-20261207-003 — retrieval-eval-set  (`feature`)

- [ ] At least 30 cases across at least 3 PDFs.
- [ ] Baseline score recorded in the arc's reconcile.

## b-20261207-004 — usage-quotas  (`feature`)

- [ ] Enforced as Nest guards or pipes before any queueing or OpenAI call.
- [ ] Tests for each limit.

## b-20261207-005 — first-vertical-slice  (`feature`)

- [ ] Verified end to end with a real 20-page PDF.
- [ ] Ingest time noted against the 10-second goal in the README.
