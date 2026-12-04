## 2. Noise-robust performance gating, ranked

### CodSpeed

**It measures simulated cycles, not wall time.** "CodSpeed instruments your benchmarks to measure
the performance of your code, simulating the CPU behavior. A benchmark will be run **only once**"
([CPU Simulation instrument](https://codspeed.io/docs/instruments/cpu/)). Cycles are estimated as
`Icycles + (L1 misses × L2/L3 cost) + (LL misses × RAM cost)`, with each instruction weighted by
measured real-hardware cost, then converted to a displayed "execution speed" via a constant
frequency. That is what makes it hardware-agnostic and immune to ambient load.

**It is a category error for this suite, and CodSpeed says so itself.** From the same page:

> To ensure that our execution speed measurements are as stable and reliable as possible, **CodSpeed
> CPU Simulation mode does not include system calls in the measurement**. Instead, we focus solely on
> the code executed within user space (the code you wrote), excluding any time spent in system calls.

A suite that is 60–75% idle waiting on real `git` and real agent executables consists almost
entirely of what that sentence excludes. Spawning a subprocess is a syscall; waiting on it is a
syscall; the child's own work is a different address space the simulation never enters. CodSpeed
would report a near-flat number while the suite's actual cost doubled. The docs even note the
excluded wall time "is recorded and this data is available in the trace view" — diagnostic, but
explicitly not in the gating metric. CodSpeed's own answer is its Walltime instrument on
"bare-metal ARM64 runners managed and provided by CodSpeed"
([Walltime](https://codspeed.io/docs/instruments/walltime/)), which captures I/O and syscalls — and
which warns "you should try and avoid running multiple benchmark processes in parallel since this
can lead to noisy measurements", i.e. the opposite of what `turbo run test` does.

**It only instruments `bench()`, never `it()`.** The docs are titled "Writing benchmarks with
vitest-bench" and show only `bench()` inside `describe()`
([vitest plugin](https://codspeed.io/docs/benchmarks/nodejs/vitest)). The shipped plugin source
settles it: `apply(_, { mode }) { if (mode !== "benchmark") … }`
(`@codspeed/vitest-plugin@5.7.1`, `dist/index.mjs:32-33`) — the plugin does not apply outside
Vitest's benchmark mode. Instrumenting the existing 1640 tests is not on offer.

**Vitest 4 is supported**, despite the docs. The docs claim "only compatible with `vitest` v3.2 and
above"; the npm registry metadata for `@codspeed/vitest-plugin@5.7.1` declares
`peerDependencies: { "vitest": "^3.2 || ^4", "vite": "^4.2.0 || ^5.0.0 || ^6.0.0 || ^7.0.0",
"tinybench": ">=2.9.0" }`. Note `vite: ^7` — this repo resolves `vite@8.2.2`, so the peer range
would not be satisfied today. **Unverified:** whether that peer range is enforced or merely warned
about under this pnpm configuration.

**Gating works and is real.** CodSpeed provides a "CodSpeed Performance Analysis" status check that
can be made required in branch protection, failing on the project's regression threshold, with an
admin-only "acknowledge" escape hatch
([performance checks](https://codspeed.io/docs/features/performance-checks/)).

**Pricing:** Free plan covers up to 5 users with unlimited runs and repositories, private
repositories included; open source gets unlimited users and 600 macro-runner minutes/month; Pro is
$15/user/month ([pricing](https://codspeed.io/pricing)). For a single-maintainer private repo the
free tier is sufficient — cost is not the objection here, measurement validity is.

### `benchmark-action/github-action-benchmark`

- **Formats:** `cargo`, `go`, `benchmarkjs`, `pytest`, `googlecpp`, `catch2`, `julia`,
  `benchmarkdotnet`, `jmh`, `benchmarkluau`, plus `customBiggerIsBetter` and `customSmallerIsBetter`.
  The custom formats take a plain JSON array where "every entry… only needs to provide `name`,
  `unit`, and `value`", with optional `range` and `extra`
  ([README](https://github.com/benchmark-action/github-action-benchmark)). Any script that can emit
  three fields per metric is a supported producer — including one that parses Vitest's JSON reporter.
- **It can fail a build.** `fail-on-alert`: "If it is set to `true`, the workflow will fail when an
  alert happens." `alert-threshold` is a ratio like `"150%"`; `fail-threshold` optionally separates
  the failing bar from the alerting bar and must be ≥ `alert-threshold`. `comment-on-alert` leaves a
  commit comment.
- **`gh-pages` is not required.** It is required only for the hosted charts.
  `external-data-json-path` names an "External JSON file which contains benchmark results until
  previous job run… this action updates the file content instead of generating a Git commit in
  GitHub Pages branch", with `save-data-file: false` and `skip-fetch-gh-pages` as companions. So
  history can live in `actions/cache` or a committed file.

Its weakness for this repo is that it compares a scalar against the previous recorded value on a
different runner at a different time. Against a 14s–56s spread, a percentage threshold either sits
above 300% (and catches nothing) or fires constantly.

### Datadog Test Optimization

- **It does track per-test duration against a baseline, with named statistics.** From the Datadog
  glossary: _baseline mean_ is "the mean duration of the same test in the default branch, calculated
  over the last week of test runs"; _absolute change_ is "the absolute difference between the test
  duration and the baseline mean"; _relative change_ is the relative form; _standard deviation
  change_ is "the number of standard deviation above the baseline mean"
  ([Datadog glossary](https://docs.datadoghq.com/glossary/?product=ci-cd)). Duration is a queryable
  facet in the Test Optimization Explorer
  ([explorer](https://docs.datadoghq.com/tests/explorer/)). Its own regression rule is extremely
  loose: a run is flagged only when duration exceeds **five times** the mean _and_ the maximum
  recorded on the default branch, with a 500 ms floor.
- **It cannot gate a PR on duration.** Datadog PR Gates supports exactly six rule types — SAST, SCA,
  code coverage, IaC scanning, secret scanning, and new flaky tests
  ([PR Gates](https://docs.datadoghq.com/quality_gates/)). There is no duration or performance rule.
  Duration regressions can notify (via a CI Test monitor) but not block.
- **Instrumenting Vitest:** `dd-trace` as a dev dependency plus
  `NODE_OPTIONS="--import dd-trace/register.js -r dd-trace/ci/init"` and `DD_TEST_SESSION_NAME`;
  Vitest ≥ 1.6.0; dd-trace v6 needs Node ≥ 22. Documented limitations: browser mode unsupported; and
  notably, "Vitest's isolation setting causes setup overhead", with the suggested mitigations being
  to disable isolation or set `DD_EXPERIMENTAL_TEST_OPT_VITEST_NO_WORKER_INIT=true` — which then
  disables custom test tags, custom spans, log correlation and failed-test replay
  ([JS test setup](https://docs.datadoghq.com/tests/setup/javascript/)). The first mitigation is
  the option this repo already rejected.

### Vitest's own facilities

- **`--reporter=json`** emits, per test file: `startTime` and `endTime` as epoch milliseconds
  (derived as the min test `startTime` and max `startTime + duration`), and per assertion:
  `duration` in milliseconds, `fullName`, `status`, and `location` when `includeTaskLocation` is on;
  plus run-level `numTotalTestSuites`, `numTotalTests` and a top-level `startTime`
  (verified in the compiled reporter, `vitest@4.1.11`,
  `dist/chunks/index.UpGiHP7g.js:3541-3608`). Per-file wall time and per-test wall time are both
  available. What is **not** in the JSON is the phase breakdown (transform / setup / import /
  tests / environment) that the terminal `Duration` line prints — and that breakdown is where the
  80.9s import cost is visible.
- **`--reporter=junit`** emits `time` in seconds on `<testcase>` and on `<testsuite>`
  ([reporters](https://vitest.dev/guide/reporters.html)). Coarser than JSON; no advantage here.
- **`slowTestThreshold`** exists, default **300 ms**: "The number of milliseconds after which a test
  is considered slow and reported as such in the results." It sets a `TestDiagnostic` flag and drives
  colouring. It does not fail a run.
- **There is no built-in baseline comparison for tests.** The only comparison in Vitest is for
  benchmarks: `benchmark.outputJson` ("benchmark output file") and `benchmark.compare` ("benchmark
  output file to compare against"), both also exposed as top-level CLI flags. Reading the compiled
  path, `compare` only supplies `baseline: options.compare?.[task.id]` into the table renderer
  (`dist/chunks/index.UpGiHP7g.js:4113,4135`) — it renders a comparison column and never influences
  the exit code. So Vitest can produce a baseline artifact and print a diff, but the fail decision
  must be written by hand.

### Ranking for this repo

1. **A committed base-vs-head paired comparison with a confidence interval, run in one job.** This is
   the only mechanism whose robustness comes from its _statistics_ rather than from special hardware,
   and the repo's own vendored dependency already implements it (§5). Both refs are measured on the
   same runner in the same minute, so ambient load is largely common-mode; the decision is made on
   the distribution of paired ratios, not on a single duration.
2. **`timeout-minutes` on the `test` job.** Crude, free, one line, and immune to nothing — but it
   converts unbounded drift into a hard failure and is what every repo surveyed actually commits.
3. **`github-action-benchmark` with `customSmallerIsBetter`,** fed from `--reporter=json`, for
   _trend recording_ with `fail-on-alert: false` and a very high `fail-threshold`. Useful as a chart;
   not a gate at this noise level.
4. **Datadog Test Optimization** — worth it only if per-test history and flake tracking are wanted
   for their own sake. It cannot gate, and its own mitigation advice points at the rejected setting.
5. **CodSpeed CPU simulation — do not adopt.** By its own documentation it excludes exactly the cost
   this suite is made of, and its plugin cannot see ordinary tests.
6. **CodSpeed Walltime on Macro Runners — do not adopt now.** It would measure the right thing, but
   it requires writing `bench()` wrappers for subprocess-backed flows, warns against the parallelism
   this suite depends on, and consumes metered minutes. Revisit only if a handful of named end-to-end
   flows become the thing worth guarding.
