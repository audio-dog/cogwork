## 1. cogwork's process map, and which tools apply where

From the repo (this worktree):

- **Electron main process** — `apps/desktop/src/main/index.ts`. Window/tray/IPC only; it spawns
  the engine daemon with `spawn(engine.command, ..., { stdio: ["ignore", "pipe", "pipe"] })` and
  supervises it (`engine-supervisor.ts`), talking over a unix socket.
- **Engine daemon** — a plain Node process (`node <engine>/index.js` packaged, `tsx` in dev; see
  `apps/desktop/src/main/engine-command.ts`). This is where orchestration and the 6–8 harness
  subprocesses live (`packages/engine/src/external-harness-runtime.ts`, `daemon.ts`).
- **Harness children** — Claude Code and similar CLIs, spawned by the daemon. Each is itself a
  Node process with its own V8 heap.
- **Renderer process(es)** — the React UI.

| Diagnostic                                               | Electron main                      | Engine daemon (plain Node) | Harness children        | Renderer                  |
| -------------------------------------------------------- | ---------------------------------- | -------------------------- | ----------------------- | ------------------------- |
| `--cpu-prof` / `--heap-prof` CLI flags                   | ✗ not an Electron switch (§3.2)    | ✓                          | ✓ (if you control argv) | ✗                         |
| `--inspect` + Chrome DevTools                            | ✓ (`chrome://inspect`)             | ✓                          | ✓                       | ✓ (built-in DevTools)     |
| `node:inspector` in-process Session                      | ✓                                  | ✓                          | —                       | ✗                         |
| `perf_hooks` ELU / `monitorEventLoopDelay`               | ✓                                  | ✓                          | —                       | ✗ (web perf APIs instead) |
| `v8.getHeapStatistics` / `writeHeapSnapshot`             | ✓                                  | ✓                          | —                       | via DevTools Memory tab   |
| Node diagnostic report                                   | ✓ (main runs Node)                 | ✓                          | ✓                       | ✗                         |
| `app.getAppMetrics()` / `process.getProcessMemoryInfo()` | ✓ (Electron-only APIs)             | ✗                          | ✗                       | partial                   |
| `contentTracing`                                         | ✓ (records all Chromium processes) | ✗                          | ✗                       | ✓                         |
| `child-process-gone` / `render-process-gone`             | observer                           | **not covered**            | **not covered**         | covered                   |
| `crashReporter` (Crashpad)                               | ✓                                  | ✗ (not a Chromium child)   | ✗                       | ✓                         |

The daemon being a plain Node process is the practical headline: everything in §4 works on it
without Electron caveats, and it is the process most likely to be the bottleneck under harness
load.

---
