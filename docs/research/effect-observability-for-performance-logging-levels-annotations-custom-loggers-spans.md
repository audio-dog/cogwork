## 3. Logging: levels, annotations, custom loggers, spans

Core modules: `effect/Logger` (`Logger.ts`), `effect/LogLevel`, plus log functions on `Effect`.

**Levels:** `Effect.log` / `logFatal` / `logError` / `logWarning` / `logInfo` / `logDebug` /
`logTrace` (`Effect.ts:13704–13863`), threshold via `References.MinimumLogLevel`
(`References.ts:349`) provided in a layer.

**Annotations:** `Effect.annotateLogs` (`Effect.ts:13944`) attaches fields to every log line in a
region; `Effect.withLogSpan(label)` (`Effect.ts:14061`) adds an elapsed-time label — cheap
"how long since X started" on every line, distinct from tracer spans.

**Custom loggers:** `Logger.make((options) => ...)` (`Logger.ts:471`) builds one from a function;
`Logger.layer([loggers], { mergeWithExisting })` (`Logger.ts:914`) installs it — exactly what the
desktop main process already does (`apps/desktop/src/main/logger.ts:21–23`). Formatters:
`Logger.formatStructured` (`Logger.ts:594`) emits `{ level, fiberId, timestamp, message, cause,
annotations, spans }` — annotations and log-spans are first-class fields, not string prefixes.
`formatJson`, `formatLogFmt`, `consolePretty` are variants. `Logger.batched` (`Logger.ts:702`)
wraps any logger with a flush window, and **`Logger.toFile(logger, path, { batchWindow })`**
(`Logger.ts:1004`) writes a string-output logger straight to an append-only file through
`FileSystem` — a zero-dependency local log sink.

**Logs relate to spans two ways:**

1. The default logger set is `[defaultLogger, tracerLogger]`
   (`internal/effect.ts:6267`). `tracerLogger` (`internal/effect.ts:6634`) turns every log call
   inside a span into a **span event** carrying the log annotations plus `effect.fiberId`,
   `effect.logLevel`, and pretty-printed cause. Exported spans therefore carry their logs with
   them for free.
2. OTLP log exporters attach `traceId`/`spanId` to log records, so logs and traces correlate in
   any backend.
