## 2. Metrics: types, snapshots, runtime health

All in core: `effect/Metric` (`.repos/effect/packages/effect/src/Metric.ts`).

**Metric types:** `Metric.counter` (`Metric.ts:2091`), `Metric.gauge` (`:2177`),
`Metric.frequency` (`:2271`), `Metric.histogram` (`:2350`, explicit `boundaries` required),
`Metric.summary` (`:2426`, quantiles), and `Metric.timer` (`:2531`) — a
`Histogram<Duration.Duration>` in milliseconds with default exponential boundaries
(0.5 ms × 2, 35 buckets, so ~0.5 ms to ~2.4 h). `Metric.linearBoundaries` and
`Metric.exponentialBoundaries` (`:3179, :3205`) build custom bucket sets.

**Writes:** `Metric.update` (`:2703`), `Metric.modify` (`:2641`),
`Metric.withAttributes(metric, attrs)` (`:2875`) for per-call dimensions, and
`Metric.CurrentMetricAttributes` (`:1608`) as a context reference that tags every metric update
in a region.

**Reads — the part that matters for a desktop app.** v4 metrics live in a plain
`Map` behind the `Metric.MetricRegistry` context reference (`Metric.ts:1640`), and three APIs
read it with no exporter involved:

- `Metric.value(metric)` (`:2591`) — one metric's state (histograms give `buckets`, `count`,
  `min`, `max`, `sum`).
- `Metric.snapshot` (`:2938`) — `Effect<ReadonlyArray<Metric.Snapshot>>`, every registered
  metric with id, description, type, attributes, and state. `Metric.snapshotUnsafe(context)`
  (`:3065`) is the synchronous form used by exporters.
- `Metric.dump` (`:2997`) — a formatted human-readable table of all metrics as a string. Perfect
  for a debug IPC command or a `cogwork` CLI subcommand.

**Runtime / fiber health — the closest thing to event-loop health.** v4 ships an optional
fiber-lifecycle metrics service (`Metric.ts:3244–3480`):

- `Metric.enableRuntimeMetricsLayer` (`:3374`) provides `Metric.FiberRuntimeMetricsImpl`, which
  maintains four built-in metrics (`Metric.ts:3214–3228`):
  - `child_fibers_active` (gauge) — current live child fibers; a leak shows as a climb.
  - `child_fibers_started`, `child_fiber_successes`, `child_fiber_failures` (incremental
    counters).
- `Metric.FiberRuntimeMetricsService` (`:3273`) is the hook interface —
  `recordFiberStart(context)` / `recordFiberEnd(context, exit)` — so a custom implementation
  can record fiber lifetimes per region or feed a leak detector. This is v4's replacement for
  v3-style `Supervisor` instrumentation (section 6).

There is no built-in event-loop-lag metric; that stays a five-line `setInterval` drift gauge fed
into a `Metric.gauge`, which then rides the same snapshot/export path.
