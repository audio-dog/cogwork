## Amendment (2026-08-27) — pre-alpha: no migrations, no cutover, no backups

This ADR was written as though cogwork had users. It does not. There is one person on one machine,
that machine's store holds nothing anyone would miss, and there has never been a released version to
move anyone from. Read under that fact, most of what this ADR decided is machinery defending a
population of zero, and the decisions below are withdrawn.

**There is no migration loop, and no migration history.** "The engine owns the migration loop" is
withdrawn, along with the choice of what drives it — a migration is no longer a TypeScript module of
statements, `drizzle-kit generate` no longer runs, and Effect's `Migrator` is not adopted after all.
A store is _created_ from the schema and _replaced_ when the schema moves. Boot opens the store,
creates the schema if the file is empty, and otherwise compares the schema it found against the one
this build would create; a mismatch reports unavailable and names the file to delete. The comparison
is exact because both sides run the same statements.

This is what this ADR's previous amendment already argued, one inference short. It said `push` is
correct against a development database and wrong "on a user's laptop… there is no CLI and no person
there". There is a person there. `drizzle-kit export` produces the create statements that ship.

`push` is _not_ adopted, for a reason that is about this ADR's own schema check rather than about
push: it reaches a schema by `ALTER TABLE`, so the DDL text and column order it leaves differ from
what the create statements produce, and an exact comparison refuses the result. Keeping a local
store across a schema change and checking the schema exactly cannot both be had; the check is worth
more here, because the store is disposable and the wrong-schema diagnosis is not.

**Withdrawn with it:** the pre-migration copy through `VACUUM INTO` — it preserved a user's data
against a failed migration, and there are no migrations and no users, while every copy it took stayed
on disk forever with no command to restore one. The compatibility check on applied migration ids, and
its mirror for shipped ids a store's history would skip. The `authoritative_records` table,
`writeAuthoritative`, and the expected-revision write: no caller, and _authoritative record_ is a noun
no `CONTEXT.md` glossary carries. The revision-and-stale-write pattern lands with
[#219](https://github.com/taylorfsteele/cogwork/issues/219)'s typed table, which wants three named
columns rather than an opaque blob.

**And no legacy cutover.** This ADR's Consequences said `~/.cogwork/runs.db` becomes the wrong
filename and that renaming it is itself a migration step. Withdrawn: the store does not adopt,
rename, import, or read it. Two attempts preceded this and both cost more than the history was worth.
Renaming forced `IF NOT EXISTS` into generated SQL and a schema check taught to forgive whatever
shape an old store had. Copying the rows instead made boot `ATTACH` a file the daemon does not own —
a `runs.db` whose `runs` was a view over a recursive CTE passed the table check and had its rows
inserted while boot reported healthy, which was demonstrated rather than argued.

**What stands.** One SQLite database per machine, at `~/.cogwork`, holding the durable records and the
run history that was `runs.db` — one file, one lock, one backup story when there is one to have. The
directory is private and so is the file. `drizzle-kit` stays adopted as a development tool that never
runs on another machine, now for `export` and `push` rather than `generate`, and its agent skills are
adopted through the workspace's `@tanstack/intent` protocol. Drizzle stays the query layer, over its
Effect driver on the store's own `SqlClient`, so the boot path and the run ledger share one connection
and one write lock. Disposability stays a policy in the adapter: run-event writes swallow and
continue, and retention stays mandatory — not to bound a copy that no longer exists, but because an
unattended run ledger reached 149 MB on the author's own machine. Failure stays closed: the daemon
starts, serves RPC, reports the store unavailable, dispatches nothing, and leaves the file untouched
as evidence.

**When this reverses.** The first time a second machine has a store worth keeping, migrations come
back — `drizzle-kit generate` for the SQL and Effect's `Migrator` to apply it, which was verified to
work and rejected here only for want of a reason. Wanting to keep a store across a schema change is
the signal to revisit this amendment.

**Pins.** `drizzle-kit` follows the `rc` tag. `drizzle-orm` is pinned to `1.0.0-rc.5-169397b` rather
than the `rc` tag, because `rc.4` calls `Schema.TaggedErrorClass` from its Effect driver — a name that
exists only on Effect's beta line — so `drizzle-orm/effect-sqlite-node` cannot be imported on the rc
line at all. Move to the release carrying that fix. `effect` moved to `4.0.0-rc.112` with it.
