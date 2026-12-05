## 5. What cogwork already does, and the gaps

**Spans:** pervasive. `Effect.fn("Service.method")` across `packages/engine/src` (dozens of
files; e.g. 24 in `commands.ts`, 11 in `connection.ts`). `Executor.runClaimed` annotates logs and
spans once with the correlation object (`packages/engine/src/executor.ts:1586–1587`), and the
desktop `engine-supervisor` does the same per-region
(`apps/desktop/src/main/engine-supervisor.ts:164–211`).

**Metrics:** six module-scope constants, counters and gauges only —
`cogwork_reconcile_rate_limit_hits_total` (`packages/engine/src/reconcile.ts:36`),
`cogwork_scheduler_runs_in_flight`, `cogwork_scheduler_budget_used`,
`cogwork_scheduler_budget_exhausted_ticks_total`, `cogwork_scheduler_job_outcomes_total`
(`packages/engine/src/scheduler.ts:30–39`), and
`cogwork_recovery_crash_loops_capped_total` (`packages/engine/src/recovery.ts:35`).

**Logging:** the daemon uses the default loggers; the desktop main process bridges Effect logs
into `electron-log` via `Logger.make` + `Logger.layer` with `formatStructured`
(`apps/desktop/src/main/logger.ts`). Noise control exists in one place:
`References.TracerEnabled` disabled on the reconcile poll (`packages/engine/src/reconcile.ts:283`).

**Export:** one config-gated layer, `telemetryLayer` in `apps/cli/src/telemetry.ts`, provided
last in `apps/cli/src/commands.ts:296`. NodeSdk with all three signals — but only when
`OTEL_EXPORTER_OTLP_ENDPOINT` is set; otherwise `NodeSdk.layerEmpty` and everything is dropped.

**Gaps, in priority order for the slowness investigation:**

1. **No duration measurement anywhere.** `Metric.timer` is unused in the workspace. Spans carry
   durations but are dropped unless an OTLP endpoint is configured — so in the failing case (a
   user's desktop under load) latency data does not exist. A span-to-SQLite tracer or a handful
   of `Metric.timer`s around subprocess spawn, harness turnaround, control-store writes, and
   scheduler tick would make p95s visible locally.
2. **No local sink.** All telemetry assumes a network collector. Nothing writes to disk or the
   existing SQLite control store; `Metric.dump` is not exposed via any CLI/IPC command.
3. **Runtime fiber metrics are off.** `Metric.enableRuntimeMetricsLayer` is not provided
   anywhere, so fiber counts/leaks are invisible. One layer at the daemon edge turns them on.
4. **The desktop main process has no tracer/metrics at all** — only the electron-log bridge.
   Engine-supervisor spans go nowhere.
5. **No event-loop lag gauge** in either process, despite "slow under load" being exactly an
   event-loop symptom in an Electron main process.
