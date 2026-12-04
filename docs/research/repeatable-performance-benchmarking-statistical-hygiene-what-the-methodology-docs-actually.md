## 2. Statistical hygiene: what the methodology docs actually prescribe

The prescriptions are consistent across every runner and guide read:

- **Node.js core benchmarking guide**
  (<https://github.com/nodejs/node/blob/main/doc/contributing/writing-and-running-benchmarks.md>):
  before/after comparisons run each benchmark on *both* builds many times (`compare.js`,
  default 30 samples) and apply an unpaired two-group **Welch's t-test** with the null
  hypothesis that the two builds perform identically. Significance is starred (one star:
  p < 0.05; two: p < 0.01; three: p < 0.001) and the guide is blunt: "if there are no stars,
  then don't make any conclusions based on the improvement." It also warns about multiple
  comparisons — run 20 benchmarks and one will look significant by chance — and recommends
  treating two stars as the minimum when many benchmarks are compared.
- **hyperfine** (<https://github.com/sharkdp/hyperfine>): warmup runs before measurement, "at
  least 10 benchmarking runs and measure for at least 3 seconds" by default, "statistical
  outlier detection to detect interference from other programs and caching effects", and an
  explicit warning that disk-I/O-heavy programs are "heavily influenced by disk caches" (warm
  vs cold cache is a benchmark design decision, not noise).
- **tinybench** (<https://github.com/tinylibs/tinybench>): "statistically analyzed latency and
  throughput values: standard deviation, margin of error, variance, percentiles" — a time-budget
  runner (default 100 ms per task) with warmup built in.
- **vitest bench** (<https://vitest.dev/api/#bench>): wraps tinybench (defaults: 500 ms `time`,
  minimum 10 `iterations`, 100 ms `warmupTime`, 5 `warmupIterations`) and carries the caveat
  "benchmarking is experimental and does not follow SemVer."
- **Effect's own `runtimeperf` harness** (see §3) is the most rigorous of the vendored
  examples: independent OS processes are the statistical observations, base and head are built
  from git worktrees and alternated per round, and the comparison is a **seeded bootstrap of
  paired median log-ratios** classified `improvement | regression | inconclusive` against
  explicit bands (2% improvement / 5% regression) — i.e., even the gate itself refuses to call
  a delta inside the noise band.

Distilled into rules for cogwork's before/after runs: warm up first (JIT, SQLite page cache);
fix the workload (same recorded stream, same multiplier); run each side ≥10 times (30 when the
expected delta is small); compare distributions (median + spread, a t-test or bootstrap), never
single numbers; report "inconclusive" when significance is absent; and treat cold-vs-warm cache
as an explicit axis, not noise.
