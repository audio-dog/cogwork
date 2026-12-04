## 4. Export paths, and local-first targets for a desktop app

Effect's own guidance (`.repos/effect/ai-docs/src/08_observability/index.md`): use the
lightweight Otlp modules from `effect/unstable/observability` in new projects; use
`@effect/opentelemetry` NodeSdk when integrating with an existing OpenTelemetry setup.

**Path A — `@effect/opentelemetry` (what cogwork uses today).** v4 modules:
`NodeSdk`, `WebSdk`, `OtelTracer`, `OtelMetrics`, `OtelLogger`, `Resource`
(`.repos/effect/packages/opentelemetry/src/`). `NodeSdk.layer` takes a `Configuration` with
`spanProcessor`, `metricReader`, and `logRecordProcessor` (each single or array,
`NodeSdk.ts:35–40`); `NodeSdk.layerEmpty` (`NodeSdk.ts:162`) is the no-op fallback. cogwork's
`apps/cli/src/telemetry.ts` already wires all three signals behind an
`OTEL_EXPORTER_OTLP_ENDPOINT` config gate. Cost: the whole `@opentelemetry/*` dependency tree.

**Path B — `effect/unstable/observability` (dependency-free OTLP).** Modules
(`.repos/effect/packages/effect/src/unstable/observability/`): `OtlpTracer`, `OtlpMetrics`,
`OtlpLogger`, `OtlpExporter`, `OtlpSerialization`, `OtlpResource`, and a combined
`Otlp.layer({ baseUrl, resource?, headers?, maxBatchSize?, *ExportInterval?, shutdownTimeout?,
... })` that posts to `/v1/logs`, `/v1/metrics`, `/v1/traces` (`Otlp.ts:35–85`). Requires only an
`HttpClient` and an `OtlpSerialization` implementation from the context — no `@opentelemetry/*`
packages. `Otlp.layerFromConfig` (`Otlp.ts:93`) reads standard `OTEL_*` env vars. The
agent-patterns doc already flags moving here as a deliberate future decision
(`docs/agent-patterns/effect-observability.md:109`).

**Path C — Prometheus pull.** `PrometheusMetrics.format` renders the registry in Prometheus text
format; `PrometheusMetrics.layerHttp` mounts a `/metrics` route on an `HttpRouter`
(`PrometheusMetrics.ts:103, 184`). The daemon already runs a local socket server, so a
scrape-or-curl endpoint is nearly free.

**Path D — Effect DevTools (live local inspection).** `effect/unstable/devtools`
(`DevTools.ts`, `DevToolsClient.ts`, `DevToolsSchema.ts`): `DevTools.layer(url?)` installs a
tracer that mirrors the current tracer and streams span snapshots, span events, and
**metric snapshots** over a WebSocket to `ws://localhost:34437` by default (`DevTools.ts:65`,
`DevToolsClient.ts:52–110`) — the Effect DevTools VS Code extension protocol. Zero backend, dev
loop only.

**Local-first targets — no network collector, fits a desktop app:**

| Target                         | Mechanism                                                                                                                                     | Effort   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Structured log file            | `Logger.formatJson` piped through `Logger.toFile` (`Logger.ts:1004`), batched                                                                 | Trivial  |
| Metrics on demand              | IPC/CLI command returning `Metric.dump` or `Metric.snapshot` JSON                                                                             | Trivial  |
| Metrics history in SQLite      | timer fiber: `Metric.snapshot` → insert rows (drizzle + `@effect/sql-sqlite-node` already in the workspace)                                   | Small    |
| Spans in SQLite                | custom `Tracer.make` (`Tracer.ts:455`): `span()` returns a `Span` whose `end(endTime, exit)` queues a row insert; batch like `Logger.batched` | Medium   |
| Live dev inspection            | `DevTools.layer()` gated behind a dev flag                                                                                                    | Trivial  |
| Full OTLP to a local collector | Path A or B pointed at a localhost collector the app ships or the user runs                                                                   | Existing |

The span-to-SQLite tracer is the highest-leverage piece for "find slow spots": every
`Effect.fn("Service.method")` span cogwork already creates becomes a queryable row
(name, duration, trace id, attributes), and slow-spot analysis is a `GROUP BY name ORDER BY
p95 DESC` query over the app's own store. The `Tracer` interface is 1 method + 1 optional hook,
and the OTLP tracer internals (`OtlpTracer.ts`) show the batching pattern to copy.
