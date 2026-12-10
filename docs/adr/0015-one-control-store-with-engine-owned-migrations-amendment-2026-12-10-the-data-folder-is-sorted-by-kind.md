## Amendment (2026-12-10) — the Data folder is sorted by kind

The previous amendment moved Electron's `userData` into the Data folder. Three kinds of data were
then mixed at its root: records that must not be lost, files that the person writes, and data that
is safe to delete. On the maintainer's machine the folder held 1.1 GB of Control store backups that
nothing removed, and the Electron cache was 1.6 GB
([#1533](https://github.com/audio-dog/cogwork/issues/1533)).

**Each kind has one place, and each place has one rule.**

| Kind                         | Place                       | Rule                                                                                      |
| ---------------------------- | --------------------------- | ----------------------------------------------------------------------------------------- |
| Records                      | the root of the Data folder | Cogwork does not delete a record. A copy of the Data folder without `cache/` is a backup. |
| Files that the person writes | `workspaces/<WorkspaceId>/` | Cogwork reads them. It removes a folder only when the person deregisters the Workspace.   |
| Data that is safe to delete  | `cache/`                    | A person can delete `cache/` when Cogwork does not run. Cogwork makes again what it uses. |

One loss comes with a deleted `cache/`. The window keeps its theme, the layout of its right panel
and its dismissed alerts in Local Storage, so these go back to their defaults. Electron cannot put
Local Storage and the HTTP cache in different folders (read in source:
`shell/browser/net/network_context_service.cc`). The theme is the only setting among them, and this
change does not make it a record.

```text
<Data folder>/                  ~/.cogwork, or COGWORK_HOME
  cogwork.sock                  the daemon socket
  control.db                    record: the Control store, with its -wal, -shm and lock entries
  control.db.plugins/           record: the provision root
  credentials.json              record: the Credential store file
  desktop/                      record: Electron userData (window state, window preferences)
  workspaces/<WorkspaceId>/     the Private workspace overlay
  cache/
    backups/                    Control store backups
    crash-dumps/                Electron crashDumps
    desktop/                    Electron sessionData (HTTP cache, code cache, Local Storage, cookies)
    diagnostics/                fatal-error reports, heap snapshots, CPU and heap profiles
    logs/main.log               the desktop log
    perf/                       performance evidence
    run-plans/                  the host-side resources of each Run
    telemetry.db                the telemetry store (ADR 0020)
```

**The records stay at the root, so no store moves.** Codex and Claude Code keep their records at
the root of the tool home, and they put the cache and the backups in folders (ran: `~/.codex/cache`,
`~/.claude/backups`). t3code has a different shape: `userdata/`, `caches/` and `worktrees/` (ran:
`~/.t3`). This is a convergence of two tools, not a standard. A `records/` folder gives no rule that
"all that is not in `cache/` or `workspaces/`" does not give, and it moves each developer's Control
store and Credential store file. The provision root is a record: an Install record points at its
copy of a Plugin, and nothing makes that copy again.

**`DataFolder` in `@cogwork/contracts` is the authority for the layout.** Each location that is safe
to delete is in its `cache` group, so new code must select the kind of a new location. The hosts
give each `cache/` location to the engine, and the backup folder is a necessary input of a Control
store boot. The engine does not calculate a `cache/` location from the path of the Control store.

**A boot removes each Control store backup that a boot made more than 30 days before.** The backup
of a rename-shaped store now goes to `cache/backups/`. The move is a rename, so `cache/` must be on
the volume of the Control store. The time of a backup is in its name
(`control.db.<13 digits of milliseconds>.<random>.backup`), and a boot removes only a name of that
shape. A file with a different name is a copy that a person made, and Cogwork does not delete it.
The rule is an age and not a count. A rule that keeps the newest _N_ loses the one backup with data
when a developer goes between two branches with different schemas, because each boot after the
first makes a backup of an almost empty store. 30 days is also the run-event retention, so an older
backup holds history that the store itself does not keep. Claude Code uses a count for a 200 KB
settings file (ran: five files in `~/.claude/backups`); a backup here can be 700 MB. A failure to
remove a backup is a warning in the log, and the boot continues.

**The Electron cache was 1.6 GB because that is the limit of Chromium, and the Vite development
server fills it.** Chromium 150 gives the HTTP cache a limit of 1280 MiB and the code cache a limit
of 320 MiB on a disk with much free space (read in source: `PreferredCacheSize` in
`net/disk_cache/cache_util.cc`).
All 27,997 entries of the HTTP cache were responses of the development server at
`http://localhost:5173` (ran: 1,257 MB). 923 MB were dependencies with a `?v=<hash>` URL, which Vite
serves with `Cache-Control: max-age=31536000,immutable`, and 323 MB were modules with a `?t=<time>`
URL from hot updates.
Each new dependency build and each hot update makes a new URL, so no old entry is used again, and
the cache grows to its limit. A packaged app loads its window from a file, and a file does not go
through the HTTP cache.

**The desktop app sets three Electron paths and one limit before `ready`.** `userData` stays at
`desktop/`, and Electron keys the single-instance lock on it. `sessionData` is `cache/desktop/`, and
`crashDumps` is `cache/crash-dumps/`. The switch `disk-cache-size` sets the limit of the HTTP cache
to 128 MiB, which is enough for about four dependency builds of the development server. A test on
Electron 43.3.0 showed two facts. With `sessionData` set, Electron wrote nothing to `userData`. With
a limit of 4 MiB, 24 MiB of responses left 3.1 MB in the cache.

**Each entry of `cache/` has a limit, with three exceptions.** The limits are: 30 days for a backup;
128 MiB for the HTTP cache and 320 MiB for the code cache, which has no Electron switch; 128 MB or
365 days for crash dumps (Crashpad); 1 MiB for the log and 1 MiB for the log before it
(`electron-log`); age and size for the telemetry store (ADR 0020). The exceptions have no limit:
performance evidence, diagnostics, and the resources of a Run that stopped without its cleanup.
Performance evidence and Run resources are small. A diagnostics file can be large, and the daemon
writes one only after a fatal error or when the person turns on profiling.

**No code moves old data.** Nothing is released. After this change, the telemetry store, the
desktop log and the Electron session data start empty in `cache/`. The copies at the old locations
stay until a person deletes them: `telemetry.db`, `run-plans/`, `perf/`, each `control.db.*.backup`
and each diagnostics file at the root, and `logs/` and the Chromium folders in `desktop/`.
