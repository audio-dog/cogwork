### The Control store (ADR [0015](../adr/0015-one-control-store-with-engine-owned-migrations.md), [#126](https://github.com/taylorfsteele/cogwork/issues/126))

**One SQLite database per machine**, at `~/.cogwork` (not Electron `userData` — a headless daemon
over SSH has no `userData`). It holds install records, Connection records, settings at every Scope
that is not a file, Runtime host bindings, minted Scope identities, the daemon's runtime limits,
store metadata, and the run history that was `runs.db` — the **Run ledger** is now a region of the
store, disposable by policy in the adapter (run-event writes swallow-and-continue; authoritative
writes raise and carry an expected revision). One file, one migration history, one backup, one
lock. The split-store alternative was overruled on precedent: a split compounds and cannot be
un-split when hosting arrives.

**The engine owns the migration loop**; Drizzle stays the query layer and its runtime `migrate()`
is never called (rejected on installed-code evidence). A migration is a TypeScript module;
`drizzle-kit` is a development-time tool only — `push` against the developer's disposable database,
`generate` produces the SQL the module is generated from; only the module ships. Boot: acquire the
lock, check compatibility, copy via `VACUUM INTO` only when a migration is pending, migrate,
validate, then dispatch. **Failure is closed**: the daemon starts, serves RPC, reports the store
unavailable, dispatches nothing; the failed database is preserved as evidence. Restore of the
pre-migration copy is a person's act. Retention on run events is mandatory — the copy is on the
boot path. The daemon's limits (global concurrency, per-workspace concurrency, daily budget) are
durable rows with a forced write order — row, then the in-memory value, then publish — and are
**not** on the Scope axis: one machine holds one value with no rival. Scheduling running/paused
stays a live control that resets to paused at launch.
