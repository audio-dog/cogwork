# Effect observability for performance work

**Question:** cogwork gets slow when 6–8 coding-agent subprocesses run at once. What does the
pinned Effect v4 rc offer for performance observability — spans, metrics, logs, export, fiber
introspection — and how can a local-first desktop app lean on it to find slow spots?

**Version ground truth:** the workspace pins `effect: 4.0.0-rc.112` and
`@effect/opentelemetry: 4.0.0-rc.112` in the `effect` catalog
(`pnpm-workspace.yaml`). Every API below was verified against the vendored v4 source in
`.repos/effect/packages/effect/src` — not against v3 memory. v3 names that do NOT exist in v4 are
called out explicitly.

**TL;DR:** Everything needed to find slow spots ships in core `effect`, not in add-on packages.
Spans come from `Effect.fn` / `Effect.withSpan` and cogwork already names a span per service
method. Metrics have a first-class in-process read path — `Metric.snapshot`, `Metric.value`, and
a human-readable `Metric.dump` — so a desktop app can poll its own metrics without any collector.
`Metric.enableRuntimeMetricsLayer` turns on built-in fiber-health metrics (`child_fibers_active`
gauge plus started/success/failure counters), the closest thing to event-loop health out of the
box. For export, v4 gives three paths: the `@opentelemetry/*` NodeSdk bridge cogwork already
wires in `apps/cli/src/telemetry.ts`, dependency-free OTLP-over-HTTP exporters in
`effect/unstable/observability`, and an Effect DevTools WebSocket layer for live local
inspection. The local-first options that need no network collector at all: `Logger.toFile`, a
custom `Logger.make` / `Tracer.make` writing to SQLite, and a timer-driven `Metric.snapshot`
poll. The biggest gaps today: no duration histograms anywhere in the workspace
(`Metric.timer` is unused), runtime fiber metrics are not enabled, the desktop main process has
no tracer at all, and telemetry only exports when an OTLP endpoint env var is set — there is no
local sink.

---

- [1. Tracing: modules and signatures](./effect-observability-for-performance-tracing-modules-and-signatures.md)
- [2. Metrics: types, snapshots, runtime health](./effect-observability-for-performance-metrics-types-snapshots-runtime-health.md)
- [3. Logging: levels, annotations, custom loggers, spans](./effect-observability-for-performance-logging-levels-annotations-custom-loggers-spans.md)
- [4. Export paths, and local-first targets for a desktop app](./effect-observability-for-performance-export-paths-and-local-first-targets-for-a-desktop-app.md)
- [5. What cogwork already does, and the gaps](./effect-observability-for-performance-what-cogwork-already-does-and-the-gaps.md)
- [6. Fiber-level introspection](./effect-observability-for-performance-fiber-level-introspection.md)
- [Sources](./effect-observability-for-performance-sources.md)
