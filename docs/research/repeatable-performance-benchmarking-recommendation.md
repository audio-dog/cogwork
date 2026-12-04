## 6. Recommendation

| Option | Pros | Cons |
| --- | --- | --- |
| **(a) Record-and-replay through the real pipeline** | Representative by construction (V8's whole argument for real-world workloads); deterministic workload — before and after see byte-identical event streams, which live LLM runs can never give; zero token cost per iteration; speed-multipliable to find cliffs; the recording already exists in `run_events` with per-event timestamps; the decode seam (`RunRecorder.replay`) and the runner shape (`Stream.fromArray` test doubles) are already in the codebase; measures cross-stage interactions (backpressure, IPC coalescing, event-loop contention) that microbenchmarks structurally cannot; enables machine-independent count gates (t3code's pattern). | Doesn't exercise agent subprocess/sandbox/worktree cost — the stream starts where the harness's stdout ends; fixtures couple to the `AgUiEvent` schema and need re-recording as it moves (k6's maintenance warning); wall-clock results still machine-dependent, so timing comparisons stay local before/after, not CI gates; small build cost (a `replayRunner` + fixture export). |
| **(b) Component microbenchmarks** | Precise attribution to one stage (ledger insert, schema decode, renderer fold); fast inner loop while optimizing that stage; strong runner support with built-in statistics (tinybench/vitest bench, Effect's own benchmark tree as templates — `splitLines.ts` is nearly the token-delta bench already); cheap to keep. | Non-representative in isolation — V8 retired Octane for exactly this failure mode, and a stage bench cannot see the interaction defects the bottleneck survey names (unbounded accumulation, per-event IPC, event-loop starvation); a stage win proven in a micro can vanish end-to-end; every vendored repo keeps micro timings out of CI gates. |
| **(c) In-situ measurement only** | Zero build cost; perfectly representative environment; catches what the lab misses. | Workload differs on every sample (the LLM never replays), so before/after deltas are confounded by workload, not just noise — no source read treats uncontrolled use as an attribution instrument; slow (real runs), costly (tokens), and the sample count the statistics require (≥10–30 per side) is impractical per fix. |

**The combination the sources support:**

1. **(a) is the measurement layer.** Build the replay runner: export 2–3 recorded streams as
   fixtures (a heavy provider run with diffs, a chatty multi-agent set, a long transcript),
   replay N concurrent copies through the registered-runner seam, and score each run with
   pipeline counts (machine-independent) plus wall-clock/latency distributions
   (machine-dependent, compared locally). This is Telemetry-over-WPR transposed: recorded real
   traffic, deterministic replay, whole real system.
2. **(b) is the drill-down layer.** When replay names a stage, write the tinybench micro for
   that stage (Effect's `benchmark/` tree is the template; `runtimeperf`'s process-isolation
   and seeded-bootstrap comparison is the upgrade path if micros ever need to gate), keep it
   for the optimization inner loop, and re-verify the win in the macro replay before claiming
   it.
3. **(c) is the validation layer.** Keep in-situ observability (spans, `Metric.timer`
   histograms per the observability doc) to detect regressions in daily use and confirm lab
   wins survive reality — never to produce the before/after number.
4. **Statistical hygiene everywhere**: warmup, fixed workload, ≥10 runs per side (30 for small
   deltas), compare distributions with significance (Welch's t-test or a seeded bootstrap), and
   report "no stars, no conclusion." Gate CI, if at all, on replay-derived counts and budgets —
   never on milliseconds.
