# Repeatable before/after performance numbers for the event pipeline

Date: 2026-09-01.

**Question.** We must measure the performance cost of specific defects and the gain from fixing
them — before/after numbers, repeatably. Real 6–8 agent runs are noisy, slow, and cost LLM
tokens. What is the standard approach for an event-driven desktop app like this one, and why?
Three candidates: (a) record-and-replay load — record real harness-event streams once (they
already persist in the run ledger) and replay them through the whole real pipeline at recorded
or multiplied speed; (b) component-level microbenchmarks of isolated stages; (c) in-situ
measurement during normal daily use, accepting the noise.

**Sources.** Primary methodology docs read directly: the Chromium Telemetry README and the
Web Page Replay (WprGo) README in the catapult repo, V8's "Retiring Octane" post, the Node.js
core benchmarking guide, the hyperfine README, tinybench's README, the vitest bench API docs,
grafana k6's "create tests from recordings" guide, the React `<Profiler>` reference on
react.dev, and MDN's `performance.measure()` page (URLs cited inline). The five vendored repos
under `.repos/` (effect, codex, opencode, t3code, biome-effect-linting-rules), surveyed for
benchmark suites, replay harnesses, and perf CI (file paths cited inline). The cogwork engine
read at this worktree's HEAD (file:line cites). Companion docs:
`docs/research/cogwork-performance-bottleneck-survey.md` (where the cost lives) and
`docs/research/effect-observability-for-performance.md` (how to instrument what the replay
exercises).

**TL;DR.** The standard is a _combination_, not one option. Industry practice (Chromium
Telemetry over Web Page Replay, k6's recorded sessions, codex's replay test culture, t3code's
replay provider adapter) is: **record real traffic once, replay it deterministically through the
real system** — replay removes the two things that make live runs unusable as a lab (the LLM's
nondeterminism and its cost) while keeping the workload representative, which is exactly the
property V8 says synthetic benchmarks lose. Microbenchmarks stay useful _after_ the macro replay
has named a guilty stage — every vendored repo that benches (effect with tinybench, codex with
divan) uses them that way, and none gates CI on their timings. In-situ measurement is the
validation layer, not the measurement layer: no primary source treats uncontrolled daily use as
a way to attribute a delta to a fix. The statistical hygiene is uniform across sources: warm up,
run many times (Node core defaults to 30 samples; hyperfine to ≥10 runs), compare distributions
with a significance test (Node: Welch's t-test — "if there are no stars, then don't make any
conclusions"), and never conclude from one run. Cogwork is unusually well-positioned for option
(a): the ledger already records every run's full event stream with per-event timestamps
(`run_events`: seq, type, data, at — `packages/engine/src/control-store-schema.ts:134-144`),
`RunRecorder.replay` already proves the decode-and-refeed seam works
(`packages/engine/src/run-recorder.ts:98-106`), and a replay `HarnessRunner` is the same shape
as the fake runners the executor tests already build from `Stream.fromArray(events)`
(`packages/engine/src/executor.test.ts:574,614-624`).

---

- [1. What established practice says, and why](./repeatable-performance-benchmarking-what-established-practice-says-and-why.md)
- [2. Statistical hygiene: what the methodology docs actually prescribe](./repeatable-performance-benchmarking-statistical-hygiene-what-the-methodology-docs-actually.md)
- [3. What the vendored repos do](./repeatable-performance-benchmarking-what-the-vendored-repos-do.md)
- [4. How a replay runner slots into cogwork](./repeatable-performance-benchmarking-how-a-replay-runner-slots-into-cogwork.md)
- [5. Renderer-side capture under replay](./repeatable-performance-benchmarking-renderer-side-capture-under-replay.md)
- [6. Recommendation](./repeatable-performance-benchmarking-recommendation.md)
