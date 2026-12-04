## 3. What the vendored repos do (and what to steal)

### effect — tinybench micros, plus a real regression harness kept out of CI

- **Microbenchmarks**: `.repos/effect/packages/effect/benchmark/` runs tinybench (devDependency
  `tinybench ^6.1.3`, `.repos/effect/packages/effect/package.json:114`) directly under `node`.
  Most relevant to cogwork's stages: `benchmark/stream/splitLines.ts` (stream throughput across
  chunking shapes, including many 8-byte chunks simulating streaming I/O — the token-delta
  analogue), `benchmark/httpapi/sseClientDecoder.ts` (schema-typed SSE decode with a synthetic
  `Response`, no network), `benchmark/rpc/RpcSerialization.ts` (json vs ndjson vs msgpack
  encode/decode, asserting round-trip correctness inside the bench), plus `Pool.ts` and the
  `schema/` benches (which pin `iterations: 1_000, warmupIterations: 100` explicitly).
- **`runtimeperf`** (`.repos/effect/packages/effect/runtimeperf/`, ~1000 LOC, own README and
  unit tests): fixture contract of `{ run, validate }` factories (synchronous, no I/O — the
  worker hard-rejects Promise-returning fixtures), a **fresh Node process per measurement** so
  processes, not tinybench samples, are the observations, base/head checked out as git
  worktrees with alternating execution order, and seeded-bootstrap classification
  (`runtimeperf/stats.mts`) with `--fail-on-regression` opt-in.
- **`typeperf`** (`.repos/effect/packages/effect/typeperf/`): gates *type-level* cost on
  committed exact thresholds (`suites/schema/thresholds.json`) — a machine-independent metric,
  which is why it can gate at all.
- **Perf CI: none for runtime timing.** The only gated perf-adjacent check is bundle size
  (`.repos/effect/.github/workflows/check.yml`, base-vs-head compare with a PR comment).
- **No fake clocks in benches.** `TestClock` appears only in correctness tests, never in the
  benchmark tree — benches are wall-clock in isolated processes.

### codex — divan micros, a Bazel macro tier, and the strongest replay test culture

- Runner is **divan** (`.repos/codex/codex-rs/Cargo.toml:328`). Microbench:
  `codex-rs/utils/image/benches/prompt_images.rs` (prompt-image loading across synthetic sizes,
  with a 48-variant pool deliberately defeating an internal cache). Macro tier:
  `codex-rs/cli/e2e_benches/codex_help.rs` — divan with `sample_count = 20, sample_size = 1`
  shelling out to the built `codex` binary, registered as the Bazel `e2e-benchmarks` suite
  (`codex-rs/BUILD.bazel:19-26`) and run with optimized builds ("Keep measured binaries
  comparable to production-style optimized builds", `justfile:109-111`).
- **CI runs benches as smoke only**: `just bench-smoke` = `cargo bench -- --test`
  (`.github/workflows/rust-ci.yml:78-79`) — proves the benches start, compares no timings.
- **Deterministic replay everywhere in tests**: a wiremock-based mock model server
  (`codex-rs/core/tests/common/responses.rs`) capturing every request; a **gated SSE server**
  (`codex-rs/core/tests/common/streaming_sse.rs`) that releases stream chunks one at a time
  behind per-chunk `oneshot` gates — the most directly transferable pattern for deterministic
  agent-stream interleaving; a `rollout-trace` crate that reduces recorded raw events back into
  conversation state, and a TUI replay mode reconstructing sessions from persisted events; 748
  insta snapshots. None of it is used for perf measurement — it is all correctness — but it is
  the record/replay substrate a perf harness would sit on.

### opencode — a product-level perf harness that deliberately refuses to gate

- **Playwright-driven scenario benchmarks** at `.repos/opencode/packages/app/e2e/performance/`:
  a shared fixture that forces exactly one machine-readable `BENCHMARK {…}` JSON line per run,
  optional Chrome DevTools trace capture (`chrome-trace.ts`), and streaming scenarios that push
  **160 scripted deltas under a deterministic 30× CPU throttle**, reporting completion time,
  throughput, RAF gap distributions, long tasks — the closest existing analogue to replaying a
  run into a renderer and scoring it.
- **Explicit anti-gating stance** (`e2e/performance/AGENTS.md`): "Benchmarks do not assert
  machine-dependent performance budgets… Assertions verify scenario and metric collection
  completion." Benchmarks run serially, against production builds, excluded from normal test
  discovery, and never in CI.
- **A packaged VCR**: `@opencode-ai/http-recorder`
  (`.repos/opencode/packages/http-recorder/`) records real Effect `HttpClient` and WebSocket
  traffic into JSON cassettes and replays deterministically; **CI is forced into replay mode**
  (`src/recorder.ts`: `if (isCI()) return "replay"`), unused recorded interactions error, and
  cassettes containing detected secrets are refused at write time (`src/redaction.ts`).
- **Deterministic load fixtures**: a seeded lorem generator with pinned IDs
  (`e2e/performance/timeline/session-timeline-stress.fixture.ts`) and a full fake server that
  synthesizes the SSE event stream from a caller-supplied event array
  (`e2e/utils/mock-server.ts`).
- **A perf research log**: `packages/opencode/perf/test-suite.md` — hypothesis / change /
  before / after / decision tables, with warmups and medians emitted by
  `script/bench-test-suite.ts`. The before/after discipline this document asks for, practiced.

### t3code — the only true CI perf gate, and it gates bytes, not milliseconds

- **Transfer budget**: hard caps on wire bytes, decoded bytes, and message counts per provider
  (`.repos/t3code/apps/server/integration/TransferBudgetReport.integration.ts`,
  `TRANSFER_BUDGET` with ~30% headroom over a deterministic 9 MB fixture), enforced by a plain
  assertion in the test suite (`apps/server/src/server.test.ts:8182`) and diffed against a
  main-branch baseline artifact into a PR comment (`.github/workflows/ci.yml:86-107`,
  `thread-transfer-report.yml`). It can gate in CI *because the metric is machine-independent*.
- **A replay provider adapter**: `TestProviderAdapter.integration.ts` feeds a scripted
  `ReadonlyArray<FixtureProviderRuntimeEvent>` per turn through a Queue/Stream as if it were a
  live provider — the budget scenario refuses to run without it ("Transfer budget history
  requires the replay adapter."). Quiescence comes from receipt draining
  (`waitForReceipt`, `drainProviderRuntime`), never sleeps
  (`OrchestrationEngineHarness.integration.ts`).
- No timing benchmarks at all.

### biome-effect-linting-rules — nothing perf-related.

### Cross-repo verdicts

1. Every repo that measures timing keeps timing out of CI gates; the two that gate (effect's
   `typeperf`, t3code's transfer budget) gate **machine-independent counts**. Counts cogwork
   can gate the same way: events ingested, SQLite inserts, IPC frames sent, renderer folds,
   bytes over the socket per replayed run — deterministic under replay, meaningful for exactly
   the defects in the bottleneck survey (per-event sends, O(n²) refolds).
2. Every deterministic event-stream harness is a replay of scripted/recorded events through the
   real consumer (codex's gated SSE server, opencode's mock SSE server and cassettes, t3code's
   replay adapter). Nobody generates load synthetically from scratch.
3. Fake clocks are for correctness, never for perf — benches are wall-clock, isolated, warmed.
