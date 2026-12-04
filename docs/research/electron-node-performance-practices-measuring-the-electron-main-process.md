## 3. Measuring the Electron main process

### 3.1 CPU profile / heap snapshot of a live main process

- **`--inspect[=port]` / `--inspect-brk[=port]`** — "Electron will listen for V8 inspector
  protocol messages on the specified port"; default 9229. Connect Chrome via `chrome://inspect`
  and use the Performance (CPU profile) and Memory (heap snapshot) tabs
  ([debugging the main process](https://www.electronjs.org/docs/latest/tutorial/debugging-main-process)).
  In dev: `electron-vite dev -- --inspect` style pass-through; the switch must reach Electron's argv.
- **In-process, no restart:** the `node:inspector` module works inside the main process. A
  `Session` can run `Profiler.enable/start/stop` and write a `.cpuprofile`, or stream
  `HeapProfiler.takeHeapSnapshot` chunks to a `.heapsnapshot` file — both loadable in Chrome
  DevTools ([node:inspector docs](https://nodejs.org/docs/latest-v24.x/api/inspector.html), which
  include both examples verbatim). `inspector.open(port)` activates the inspector at runtime
  without launch flags. This is the standard way to add a "capture profile now" debug command to a
  running app.
- **`v8.writeHeapSnapshot(file)`** also works, with two documented costs: "requires memory about
  twice the size of the heap" (OOM risk) and "a synchronous operation which blocks the event loop"
  ([v8 docs](https://nodejs.org/docs/latest-v24.x/api/v8.html)). Prefer it for the daemon over the
  main process; in the main process it freezes the UI while it runs.

### 3.2 Flag caveats specific to Electron

- Electron's [command-line switches](https://www.electronjs.org/docs/latest/api/command-line-switches)
  support only a subset of Node flags (`--inspect*`, `--diagnostic-dir`, deprecation/warning
  traces, `--js-flags`). **`--cpu-prof` and `--heap-prof` are not listed** — they are not usable
  on the main process as switches. `--js-flags` (V8 flags, e.g. `--max-old-space-size`) "must be
  passed on startup" to affect the main process.
- `NODE_OPTIONS` is supported as a subset in dev, but "explicitly disallowed in packaged apps"
  except two http options, and ignored entirely if the `nodeOptions` fuse is disabled
  ([environment variables](https://www.electronjs.org/docs/latest/api/environment-variables)).
  Do not build a profiling workflow on `NODE_OPTIONS` for the main process.

### 3.3 Whole-app tracing and metrics

- **`contentTracing`** — "Collect tracing data from Chromium to find performance bottlenecks and
  slow operations" across **all** processes; `startRecording`/`stopRecording([file])`, view in the
  `chrome://tracing` viewer (the doc notes Perfetto has trouble with memory-infra dumps). Usable
  only after `app` `ready` ([contentTracing docs](https://www.electronjs.org/docs/latest/api/content-tracing)).
  This is the tool for "which process is busy and when," not line-level attribution.
- **`app.getAppMetrics()`** — array of `ProcessMetric` (per-process CPU and memory) for every
  process associated with the app ([app docs](https://www.electronjs.org/docs/latest/api/app)).
  Note: this sees Chromium-managed processes, not the daemon's harness children — poll those with
  `pidusage`-style OS sampling or from the daemon itself.
- **`process.getProcessMemoryInfo()`** — Electron extension; resolves `{ residentSet, private,
  shared }` in kilobytes. macOS caveat: `residentSet` is unavailable because "macOS performs
  in-memory compression of pages," so use `private` there
  ([process docs](https://www.electronjs.org/docs/latest/api/process)). Same page:
  `process.getCPUUsage()`, `process.getSystemMemoryInfo()`, `process.getHeapStatistics()`.

---
