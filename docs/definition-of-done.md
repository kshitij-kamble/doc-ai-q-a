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
