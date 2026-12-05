## 4. Measuring the engine daemon (plain Node 24)

All first-party, all stable on Node 24 unless noted
([cli docs](https://nodejs.org/docs/latest-v24.x/api/cli.html)):

- **`--cpu-prof`** — "Starts the V8 CPU profiler on start up, and writes the CPU profile to disk
  before exit" (`*.cpuprofile`, open in Chrome DevTools Performance tab). Tune with
  `--cpu-prof-dir`, `--cpu-prof-interval` (default 1000µs), `--cpu-prof-name`. Stable since
  v22.4.0.
- **`--heap-prof`** — sampling heap profiler over the process lifetime (`*.heapprofile`).
- **`--heapsnapshot-signal=SIGUSR2`** — write a heap snapshot on demand from a live process with
  `kill -USR2 <pid>`.
- **`--heapsnapshot-near-heap-limit=N`** — "Writes a V8 heap snapshot to disk when the V8 heap
  usage is approaching the heap limit" — the standard OOM-crash forensics flag.
- **`--inspect` / SIGUSR1** — Node activates the inspector on `SIGUSR1` at the `--inspect-port`
  address, so a live daemon can be attached to after the fact.
- **Diagnostic report** — "a JSON-formatted diagnostic summary … intended for development, test,
  and production use, to capture and preserve information for problem determination." Trigger with
  `--report-on-fatalerror`, `--report-on-signal`, `--report-uncaught-exception`, or
  `process.report.writeReport()`. Contains `javascriptHeap`, `resourceUsage`, and the full list of
  active **libuv handles** — the fastest way to see "what is this stuck daemon waiting on"
  ([report docs](https://nodejs.org/docs/latest-v24.x/api/report.html)).

Because `resolveEngineCommand` builds the daemon's argv in
`apps/desktop/src/main/engine-command.ts`, a debug env var can inject these flags without touching
Electron at all.

### 4.1 Detecting event-loop blocking (the usual "chugging" cause)

Two first-party signals, both cheap enough to run always-on
([perf_hooks docs](https://nodejs.org/docs/latest-v24.x/api/perf_hooks.html)):

- **`perf_hooks.monitorEventLoopDelay({ resolution })`** — "samples and reports the event loop
  delay over time. The delays will be reported in nanoseconds." Gives an `ELDHistogram`
  (`mean`, `max`, `percentile(99)`). A p99 delay in the tens of milliseconds means something is
  running long synchronous work on the loop.
- **`performance.eventLoopUtilization()`** — ELU "represents the percentage of time the event
  loop has spent outside the event loop's event provider (e.g. `epoll_wait`)"; diff two readings
  with `eventLoopUtilization(prev)` to get utilization over an interval. Sustained ELU near 1.0
  means the loop is CPU-bound (or blocked).
- **`PerformanceObserver` with `entryTypes: ['gc']`** attributes pauses to garbage collection —
  the tell for heap pressure as opposed to application code.

Both work in the Electron main process too (it runs Node). Wiring a periodic log of
`{ eluDelta, loopDelayP99, v8.getHeapStatistics().used_heap_size }` per process is the standard
minimal instrumentation before any optimization. `v8.getHeapStatistics().heap_size_limit` reports
the ceiling: "either the default limit, determined by system resources, or the value passed to the
`--max_old_space_size` option" ([v8 docs](https://nodejs.org/docs/latest-v24.x/api/v8.html)).

---
