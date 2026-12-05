# Preventing test-suite performance drift with machinery

Date: 2026-09-03.

> **This is a research record, not the plan.** The decision it fed is ADR
> [0022](../adr/0022-a-sensor-lives-where-its-signal-is-produced.md), and the decision departs from
> the recommendation below in three places. `turbo run test --affected` (recommendation 3) was
> **rejected**: CI must run every test on every pull request, and a warm cache already resolves an
> unchanged package in 0.12s, so it bought seconds at the cost of a guarantee. The measurement was
> made **fortnightly** rather than continuous, because the problem does not warrant more. And the
> comparison in recommendation 4 became the sensor itself rather than a separate hand-run tool: one
> job measures current `main` against a **baseline commit** on the same runner, which this survey
> did not consider and which is what makes a slow cadence sound. Everything else below carried
> through, including all five "do not adopt" findings.

**Question.** How does this repo automatically stop its test suite getting slower, so that slowness
is caught by machinery instead of by a human filing a ticket every month? Can a Biome GritQL plugin
count things in a file? Which performance gate survives a noisy 4-vCPU runner? What reduces the
repeated module-import cost now that `isolate: false` is rejected? Can Turborepo per-package caching
and one Vitest scheduler coexist? And what do Effect, Vitest, Vite, Biome and Turborepo actually
commit for this?

**Sources.** Primary only. The Biome 2.5.11 binary in this worktree, driven directly with test
fixtures (`biome lint`, `biome explain`) — the GritQL answers in §1 are measured, not read. The
installed `vitest@4.1.11` package: its shipped `.d.ts` JSDoc and its compiled reporter code. The
Vitest v4 documentation source at tag `v4.1.11` read from the repository, because the live
`vitest.dev` now serves v5 docs and this repo pins `^4.1.10` (`pnpm-workspace.yaml:34`). The
vendored Effect repo at `.repos/effect`. The committed workflow and config files of
`vitest-dev/vitest`, `vitejs/vite`, `biomejs/biome` and `vercel/turborepo`, read through the GitHub
API. Official docs for GritQL, CodSpeed, `github-action-benchmark`, Datadog Test Optimization and
Turborepo. The shipped source of `@codspeed/vitest-plugin@5.7.1` and its npm registry metadata.

**TL;DR.** Counting is **not expressible** in Biome 2.5.11's GritQL: accumulation across matches
silently stops at the first match (measured: three `it()` calls accumulate to a list of length 1),
`bubble` cannot pierce an accumulator, numeric ordering predicates fail to compile, and diagnostic
messages do not interpolate variables at all. So "fail if a file declares more than N tests" cannot
be a Grit plugin — but Biome ships `complexity/noExcessiveLinesPerFunction`, and a whole family of
test-hygiene rules already gated on the `vitest` dependency, all currently unset in `biome.json`.
CodSpeed's default instrument is a **category error for this suite**: its own docs say "CodSpeed CPU
Simulation mode does not include system calls in the measurement", and this suite is 60–75% idle on
subprocesses, so the instrument would measure almost none of the real cost; its plugin also only
applies in Vitest's `benchmark` mode, so it never sees an ordinary `it()`. Vitest has no built-in
baseline comparison for tests (only `benchmark.compare`, which renders a column and never changes
the exit code). The one mechanism that is both noise-robust and cheap is the shape Effect already
committed and Vitest already documents: **paired base-vs-head measurement plus a bootstrap
confidence interval on the median ratio**, plus **`timeout-minutes` as a crude ceiling** — and the
crucial structural fix, which is that `turbo run test` will start up to **10** concurrent Vitest
pools by default on 4 vCPU. No repo surveyed commits a timing budget for its own test suite; Effect's
`runtimeperf-compare --fail-on-regression` exists and is **wired into no workflow at all**.

---

- [1. GritQL and Biome: counting is not available](./preventing-test-suite-performance-drift-gritql-and-biome-counting-is-not-available.md)
- [2. Noise-robust performance gating, ranked](./preventing-test-suite-performance-drift-noise-robust-performance-gating-ranked.md)
- [3. Reducing import cost without isolate: false](./preventing-test-suite-performance-drift-reducing-import-cost-without-isolate-false.md)
- [4. Sharding, and the Turborepo-vs-one-scheduler tension](./preventing-test-suite-performance-drift-sharding-and-the-turborepo-vs-one-scheduler-tension.md)
- [5. Prior art: what is actually committed](./preventing-test-suite-performance-drift-prior-art-what-is-actually-committed.md)
- [6. Carry-over from the auto-filing research](./preventing-test-suite-performance-drift-carry-over-from-the-auto-filing-research.md)
- [Recommendation](./preventing-test-suite-performance-drift-recommendation.md)
- [Bottom line](./preventing-test-suite-performance-drift-bottom-line.md)
