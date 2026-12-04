## 6. Fiber-level introspection

**v3 memory that does not apply:** v4 has **no `Supervisor` module** (nothing in
`.repos/effect/packages/effect/src/`), no `Fiber.dump`/`Fiber.dumpAll`, and no
`FiberRefs`-based runtime metrics flag. What exists instead:

- **`Metric.FiberRuntimeMetrics`** (section 2) is the supervision hook: the runtime calls
  `recordFiberStart`/`recordFiberEnd(context, exit)` on every child fiber when the service is
  provided (`Metric.ts:3273–3374`). A custom implementation can time fiber lifetimes, count by
  region (via context), or detect leaks; the default one maintains the four `child_fiber*`
  metrics.
- **`Fiber.getCurrent()`** (`Fiber.ts:568`) returns the running fiber, and the `Fiber` interface
  (`Fiber.ts:70–92`) exposes `id`, **`currentOpCount`** (ops since last yield — a direct "is
  this fiber hogging the loop" probe), `currentSpan`, `currentScheduler`, `maxOpsBeforeYield`,
  and `pollUnsafe()`.
- **Scheduler fairness knobs** (`Scheduler.ts:269–299`): `Scheduler.MaxOpsBeforeYield`
  (default 2048 ops before a cooperative yield — lower it to make CPU-bound fibers yield more
  often) and `Scheduler.PreventSchedulerYield` (the footgun that lets a fiber monopolize the
  thread; worth grepping for when hunting a hog).
- **Fiber registries you already own:** `FiberSet` / `FiberMap` / `FiberHandle` (core modules)
  track forked fibers with lifecycle; their sizes are trivially exported as gauges, giving
  per-subsystem fiber counts rather than the global `child_fibers_active`.
- **DevTools** (section 4, Path D) streams live spans and metric snapshots, which in practice is
  the fastest "what is running right now" view during development.

For "which fiber hogs the event loop" specifically, the practical v4 recipe is:
`enableRuntimeMetricsLayer` + an event-loop-lag gauge to see _that_ it happens, and span
durations (SQLite tracer or OTLP) to see _where_ — there is no built-in per-fiber CPU profiler,
and long-running synchronous work between yields shows up as lag correlated with whichever spans
are open.
