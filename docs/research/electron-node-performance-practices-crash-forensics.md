## 6. Crash forensics

- **`app.on('child-process-gone')`** — fires when a Chromium-managed child (types: `Utility`,
  `GPU`, `Zygote`, `Sandbox helper`, …) dies; `details.reason` is one of `clean-exit`,
  `abnormal-exit`, `killed`, `crashed`, `oom`, `launch-failed`, `integrity-failure`,
  `memory-eviction`, plus `exitCode` ([app docs](https://www.electronjs.org/docs/latest/api/app)).
  **Scope caveat:** this covers Chromium's own children and `utilityProcess` — it does **not** see
  the engine daemon or harness children spawned with `child_process.spawn`. For those, log
  `'close'`/`'exit'` codes and signals yourself (the supervisor in
  `apps/desktop/src/main/engine-supervisor.ts` is the right seam), and give the daemon
  `--report-on-fatalerror` + `--heapsnapshot-near-heap-limit` so a V8 OOM leaves evidence.
- **`app.on('render-process-gone')` / `webContents` equivalent** — same shape for renderers,
  including `oom`.
- **`crashReporter.start()`** — Crashpad-based native crash capture; "should be called as early as
  possible in app startup, preferably before `app.on('ready')`", "collects crashes from all
  subsequently created processes", and "cannot be disabled once started". With
  `uploadToServer: false` and no server, "crash reports will be collected and stored in the
  crashes directory, but not uploaded" (`app.getPath('crashDumps')`) — a zero-infrastructure way
  to keep local minidumps ([crashReporter docs](https://www.electronjs.org/docs/latest/api/crash-reporter)).
  It captures native crashes of Electron processes, not JS-level failures and not the daemon.

---
