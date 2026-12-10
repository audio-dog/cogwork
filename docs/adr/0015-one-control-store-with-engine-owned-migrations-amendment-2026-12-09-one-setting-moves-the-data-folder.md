## Amendment (2026-12-09) — one setting moves the data folder

The decision put the Control store at `~/.cogwork` and kept it out of Electron's `userData`. Two
needs now ask for a second instance on one machine: scenario tests that start the built app
([#1514](https://github.com/audio-dog/cogwork/issues/1514)), and a stable build beside a rework
build. Boot converges the Control store to the schema of the build that starts, so two builds must
not share one store.

**`~/.cogwork` is the default Data folder, and `COGWORK_HOME` moves it.** Every path that Cogwork
writes for itself comes from that one folder: the Control store, the telemetry store (ADR 0020), the
daemon socket, the credential file, the provision root, and Electron's `userData` at
`<folder>/desktop`, which holds the desktop log in `logs/main.log`. The CLI's `--socket`,
`--control-store` and `--credentials` flags are removed, because a per-path override can split one
instance across two folders; the telemetry store already escaped `--control-store` that way. The
desktop app passes the folder to the daemon as `COGWORK_HOME`, and it sets `userData` before it asks
for the single-instance lock. Electron keys that lock, the session data and the crash dumps on
`userData`, so an instance on another Data folder gets its own lock.

**The setting fails closed.** A relative path, a `~` path, or a folder whose socket path is longer
than 103 bytes stops the start with an error. A relative path would resolve against the working
folder of each process, so two CLI commands run from two folders would reach two instances; t3code
resolves a relative path and expands `~`, and Cogwork deliberately does not. macOS truncates a
longer socket path without an error, so two folders could share one socket. An empty value means the default, as in the XDG Base Directory
specification and in Effect's environment `ConfigProvider`.

**What changes in the decision.** "Not Electron's `userData`" now reads the other way round:
Electron's `userData` lives inside the Data folder. The reason for the decision stands — the daemon
also runs without the desktop app — and it is why the folder is not in `~/Library/Application Support`.
Electron's caches now sit in the Data folder too. _(Amended — the
[amendment of 2026-12-10](./0015-one-control-store-with-engine-owned-migrations-amendment-2026-12-10-the-data-folder-is-sorted-by-kind.md)
sorts the folder by kind: the desktop log and Electron's session data are in `cache/`.)_

**Prior art, a convergence and not a standard.** t3code reads `T3CODE_HOME` (default `~/.t3`) and
derives its own state from it, but keeps Electron's `userData` in the platform folder, named by dev
or packaged build. VS Code's `--user-data-dir` moves Electron's data. Cargo (`CARGO_HOME`), GnuPG
(`GNUPGHOME`) and the Harness CLIs (`CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `CURSOR_CONFIG_DIR`) use one
variable for one tool home. Cogwork takes the variable from t3code and the `userData` move from
VS Code, because two instances of the same build must get two locks.
