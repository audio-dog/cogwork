# Electron + Node performance: measurement and improvement practices

**Question:** cogwork gets slow and crashes when it orchestrates 6–8 concurrent coding-agent
subprocesses. What are the standard, officially documented practices for profiling, measuring, and
improving performance in an Electron + Node desktop app — and which tools apply to which of
cogwork's processes?

All claims below cite the owning primary source (electronjs.org docs, nodejs.org docs, or vendor
source repos), fetched 2026-09-01. Versions are targeted to what the repo pins: Electron `^43.3.0`
(`apps/desktop/package.json`), which bundles **Node.js 24.17.0, Chromium 150, V8 15.0**
([Electron 43 release](https://releases.electronjs.org/release/v43.0.0),
[blog](https://www.electronjs.org/blog/electron-43-0)).

**TL;DR:** Electron's own guidance is "profile first, optimize the hot spot"
([performance checklist](https://www.electronjs.org/docs/latest/tutorial/performance)). cogwork's
process map matters more than any single tool: the engine daemon is a **plain Node process**
(spawned from `apps/desktop/src/main/index.ts` via `child_process.spawn`, entry resolved in
`apps/desktop/src/main/engine-command.ts`), so the full Node diagnostics toolbox (`--cpu-prof`,
`--heap-prof`, diagnostic reports, `monitorEventLoopDelay`, ELU) applies to it directly. The
Electron main process is more restricted — Node CLI profiling flags are not Electron switches and
`NODE_OPTIONS` is disallowed in packaged apps — so profile it with `--inspect` + Chrome DevTools or
the in-process `node:inspector` API. The likeliest mechanical causes of "slow under 6–8 harnesses"
are (a) event-loop blocking in the daemon or main process — detect with
`perf_hooks.monitorEventLoopDelay` / `eventLoopUtilization`, (b) unmanaged subprocess stdout
volume (pipe backpressure and per-chunk processing), and (c) per-process V8 heap pressure — each
Node child is a full V8 instance, and Node's docs explicitly warn against spawning many of them.
Crash forensics: `child-process-gone` / `render-process-gone` cover only Chromium-managed
processes, **not** `child_process.spawn` children — the daemon and harness children need Node-side
forensics (`close`/`exit` codes and signals, `--report-on-fatalerror`,
`--heapsnapshot-near-heap-limit`).

---

- [1. cogwork's process map, and which tools apply where](./electron-node-performance-practices-cogwork-s-process-map-and-which-tools-apply-where.md)
- [2. Electron's official performance guidance](./electron-node-performance-practices-electron-s-official-performance-guidance.md)
- [3. Measuring the Electron main process](./electron-node-performance-practices-measuring-the-electron-main-process.md)
- [4. Measuring the engine daemon](./electron-node-performance-practices-measuring-the-engine-daemon.md)
- [5. Multi-process resource behavior under 6–8 harnesses](./electron-node-performance-practices-multi-process-resource-behavior-under-6-8-harnesses.md)
- [6. Crash forensics](./electron-node-performance-practices-crash-forensics.md)
- [7. Architectural remedies, with their official backing](./electron-node-performance-practices-architectural-remedies-with-their-official-backing.md)
- [8. Version caveats](./electron-node-performance-practices-version-caveats.md)
- [9. Suggested measurement order for cogwork's symptom](./electron-node-performance-practices-suggested-measurement-order-for-cogwork-s-symptom.md)
