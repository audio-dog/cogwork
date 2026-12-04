## 1. Tracing: modules and signatures

The tracer lives in core: `effect/Tracer` (`.repos/effect/packages/effect/src/Tracer.ts`).
There is no separate tracing package.

**Creating spans** (`.repos/effect/packages/effect/src/Effect.ts`):

- `Effect.withSpan(name, options?)` — wraps an effect in a child span; data-first and data-last
  overloads, and the data-last form accepts a function of the call args to compute options
  (`Effect.ts:8318`).
- `Effect.fn(name, options?: SpanOptionsNoTrace)` — a traced function constructor: every call
  runs inside a span named `name`, with optional static attributes (`Effect.ts:13605`). This is
  cogwork's house pattern (`Effect.fn("Service.method")`).
- `Effect.makeSpan` / `Effect.makeSpanScoped` / `Effect.useSpan` / `Effect.withSpanScoped` —
  manual span lifecycle (`Effect.ts:8235–8359`).
- `Effect.currentSpan` — the current `Span` or `NoSuchElementError` (`Effect.ts:8066`).

**Span options** (`Tracer.ts:246–276`, `SpanOptionsNoTrace`): `attributes`, `links`, `parent`,
`root`, `annotations`, `kind` (OpenTelemetry span kind: internal/server/client/producer/consumer),
`sampled`, and `level` — a per-span `LogLevel` that interacts with `Tracer.CurrentTraceLevel` /
`Tracer.MinimumTraceLevel` (`Tracer.ts:563, 592`) for level-based span filtering.

**Attributes and correlation:**

- `Effect.annotateSpans(effect, record)` — attributes on every span in a region
  (`Effect.ts:7994`).
- `Effect.annotateCurrentSpan(record)` — computed attributes on the span you are in
  (`Effect.ts:8036`).
- `Effect.linkSpans` — causal links between separate traces, e.g. retry attempts
  (`Effect.ts:8198`).

**The Tracer service** is a `Context.Reference` — `Tracer.Tracer` (`Tracer.ts:632`) — with a
tiny interface: one `span(options)` method returning a `Span`, plus an optional `context` hook
(`Tracer.ts:29–43`). `Tracer.make(options)` (`Tracer.ts:455`) builds one. A `Span`
(`Tracer.ts:372`) carries `name`, `spanId`, `traceId`, `attributes`, `status`, and mutators
`end(endTime, exit)`, `attribute(key, value)`, `event(name, time, attrs)`, `addLinks`. This
interface is small enough that a custom SQLite-writing tracer is an afternoon of work (section 4).

**Cost controls** (`.repos/effect/packages/effect/src/References.ts`):

- `References.TracerEnabled` (`References.ts:391`) — disable tracing for a subtree; cogwork
  already uses this on the reconcile poll (`packages/engine/src/reconcile.ts:283`).
- `References.TracerTimingEnabled` (`References.ts:547`) — turn off timestamp capture while
  keeping span structure.
- `Tracer.DisablePropagation` (`Tracer.ts:540`).
