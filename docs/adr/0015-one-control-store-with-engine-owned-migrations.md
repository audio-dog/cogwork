# 0015 — One local Control store, with engine-owned migrations

- **Status:** accepted
- **Date:** 2026-08-25
- **Amended:** 2026-08-25 — `drizzle-kit` is adopted as a development tool, see [Amendment](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-08-25-drizzle-kit-is-adopted-as-a-development.md#amendment-2026-08-25--drizzle-kit-is-adopted-as-a-development-tool)
- **Amended:** 2026-08-27 — pre-alpha: no migrations, see [Amendment](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-08-27-pre-alpha-no-migrations-no-cutover-no.md#amendment-2026-08-27--pre-alpha-no-migrations-no-cutover-no-backups)
- **Amended:** 2026-09-01 — migrations return as declarative convergence, see [Amendment](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-09-01-migrations-return-as-declarative.md#amendment-2026-09-01--migrations-return-as-declarative-convergence)
- **Amended:** 2026-09-10 — run-event retention is bounded without breaking owned transcripts, see [Amendment](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-09-10-run-event-retention-is-bounded-without.md#amendment-2026-09-10--run-event-retention-is-bounded-without-breaking-owned-transcripts)
- **Amended:** 2026-10-30 — a table that gains a required column is recreated, see [Amendment](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-10-30-a-table-that-gains-a-required-column-is.md#amendment-2026-10-30--a-table-that-gains-a-required-column-is-recreated)
- **Amended:** 2026-12-09 — one setting moves the data folder, see [Amendment](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-12-09-one-setting-moves-the-data-folder.md#amendment-2026-12-09--one-setting-moves-the-data-folder)
- **Amended:** 2026-12-10 — the Data folder is sorted by kind, see [Amendment](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-12-10-the-data-folder-is-sorted-by-kind.md#amendment-2026-12-10--the-data-folder-is-sorted-by-kind)
- **Amended by:** ADR [0056](./0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md) (2026-12-14) — the Thread store, `threads.db`, is a second database file for records, and the run-event retention goes with the Run ledger
- **Amended by:** ADR [0060](./0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) (2026-12-15) — the Data folder gets one more place for files that the person writes: `scratch/`, with one folder for each thread that has no Project. `workspaces/` becomes `projects/`
- **Amended by:** ADR [0062](./0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md) (2026-12-15) — the Control store holds no setting. Each setting is in a Settings file, and a person can edit that file by hand. The install records, the Connection records and the bindings of a Project stay in the Control store.
- **Amended by:** ADR [0067](./0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md) (2026-12-15) — the Data folder gets one more place for files that the person writes: `worktrees/`, with one worktree folder for each branch that a thread or a Run works on. A setting gives a different location
- **Amended by:** ADR [0070](./0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md) (2026-12-16) — the Data folder gets one more record at its root: the file that lists the Harness processes that Cogwork started, which the next boot reads. `cache/run-plans/` goes with the stored Run plan

- [Context](./0015-one-control-store-with-engine-owned-migrations-context.md)
- [Decision](./0015-one-control-store-with-engine-owned-migrations-decision.md)
- [Considered Options](./0015-one-control-store-with-engine-owned-migrations-considered-options.md)
- [Consequences](./0015-one-control-store-with-engine-owned-migrations-consequences.md)
- [Amendment (2026-08-25) — drizzle-kit is adopted as a development tool](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-08-25-drizzle-kit-is-adopted-as-a-development.md)
- [Amendment (2026-08-25) — the daemon's runtime limits are a record kind](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-08-25-the-daemon-s-runtime-limits-are-a.md)
- [Amendment (2026-08-25) — the Control store gains a Connection record](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-08-25-the-control-store-gains-a-connection.md)
- [Amendment (2026-08-27) — pre-alpha: no migrations, no cutover, no backups](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-08-27-pre-alpha-no-migrations-no-cutover-no.md)
- [Amendment (2026-09-01) — migrations return as declarative convergence](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-09-01-migrations-return-as-declarative.md)
- [Amendment (2026-09-10) — run-event retention is bounded without breaking owned transcripts](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-09-10-run-event-retention-is-bounded-without.md)
- [Amendment (2026-10-30) — a table that gains a required column is recreated](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-10-30-a-table-that-gains-a-required-column-is.md)
- [Amendment (2026-12-09) — one setting moves the data folder](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-12-09-one-setting-moves-the-data-folder.md)
- [Amendment (2026-12-10) — the Data folder is sorted by kind](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-12-10-the-data-folder-is-sorted-by-kind.md)
