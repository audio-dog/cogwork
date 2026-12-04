## Sources

- `pnpm-workspace.yaml` — `effect` catalog pinned at `4.0.0-rc.112`.
- `.repos/effect/packages/effect/src/Effect.ts:8318` (`withSpan`), `:13605` (`fn` + span
  options), `:7994–8235` (annotate/link/make span), `:13704–13863` (log levels), `:13944`
  (`annotateLogs`), `:14061` (`withLogSpan`), `:4723` (`timed`).
- `.repos/effect/packages/effect/src/Tracer.ts:29` (Tracer interface), `:246–276`
  (`SpanOptions`), `:372` (Span interface), `:455` (`make`), `:563–592` (trace levels).
- `.repos/effect/packages/effect/src/Metric.ts:2091–2531` (constructors incl. `timer`),
  `:2591` (`value`), `:2938` (`snapshot`), `:2997` (`dump`), `:3065` (`snapshotUnsafe`),
  `:1640` (`MetricRegistry`), `:3214–3480` (fiber runtime metrics).
- `.repos/effect/packages/effect/src/Logger.ts:471` (`make`), `:594` (`formatStructured`),
  `:702` (`batched`), `:914` (`layer`), `:1004` (`toFile`);
  `internal/effect.ts:6267, 6634` (default logger set, `tracerLogger` span events).
- `.repos/effect/packages/effect/src/References.ts:349, 391, 547` (`MinimumLogLevel`,
  `TracerEnabled`, `TracerTimingEnabled`).
- `.repos/effect/packages/effect/src/Scheduler.ts:269, 295` (`MaxOpsBeforeYield`,
  `PreventSchedulerYield`).
- `.repos/effect/packages/effect/src/unstable/observability/Otlp.ts:35, 93`,
  `PrometheusMetrics.ts:103, 184`, and the `OtlpTracer`/`OtlpMetrics`/`OtlpLogger` modules.
- `.repos/effect/packages/effect/src/unstable/devtools/DevTools.ts:65`,
  `DevToolsClient.ts:52–110`, `DevToolsSchema.ts:466`.
- `.repos/effect/packages/opentelemetry/src/NodeSdk.ts:35–40, 109, 162`.
- `.repos/effect/ai-docs/src/08_observability/index.md` — Otlp-vs-NodeSdk guidance.
- Workspace: `apps/cli/src/telemetry.ts`, `apps/cli/src/commands.ts:296`,
  `apps/desktop/src/main/logger.ts`, `apps/desktop/src/main/engine-supervisor.ts:164–211`,
  `packages/engine/src/scheduler.ts:30–39`, `packages/engine/src/reconcile.ts:36, 283`,
  `packages/engine/src/recovery.ts:35`, `packages/engine/src/executor.ts:1586`,
  `docs/agent-patterns/effect-observability.md`.
