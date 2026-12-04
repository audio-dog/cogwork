## Recommendation

**Adopt.**

1. **`timeout-minutes` on every job in `.github/workflows/pull-request.yml`.** It has none today.
   Effect puts 10 on all nine jobs; Vitest 30 on test; Turborepo 15–25 everywhere. This is the only
   mechanism universally present in the prior art, it costs one line per job, and it turns unbounded
   drift into a failure. Set it generously — the measured spread tops out near 56s, so a 10-minute
   ceiling cannot be tripped by noise, only by genuine drift or a hang.
2. **`--concurrency` on `turbo run test`.** The default is 10; the runner has 4 vCPU; eight packages
   each start their own Vite main thread. This is the single largest lever identified, it is one
   flag, it preserves per-package caching completely, and it directly addresses the measured 14s–56s
   spread. Vitest's own sharding docs supply the arithmetic (`(1 + workers) × shards = CPUs`).
3. **`turbo run test --affected` in CI.** Documented, and committed in Turborepo's own CI. Narrows
   the fleet on top of the existing Turborepo cache without touching Vitest config.
4. **A committed `test:compare` script on Effect's model, invoked manually, not in CI.** Measure the
   suite at `--base` and `--head` in git worktrees on the same machine minutes apart, N paired rounds,
   and decide with a bootstrap confidence interval on the median ratio with a fixed seed and an
   explicit `inconclusive` verdict — `.repos/effect/packages/effect/runtimeperf/stats.mts:61-131` is
   a working implementation to follow. Paired same-machine measurement is the only thing that
   survives a 4× ambient-load swing, and `inconclusive` is what stops a noisy gate becoming a gate
   everyone ignores. Do not put it on the PR path: Effect built exactly this and wired it into no
   workflow, which is evidence about cost, not about correctness.
5. **The two Biome test-hygiene rules that are recommended for the `test` domain and currently
   unset:** `noDuplicateTestHooks` and `noExportsInTest` (both default `error`), plus `noFocusedTests`
   (default `warn`) which guards against a focused test silently shrinking the suite. Free, already
   gated on the `vitest` dependency this repo has in every package, no plugin needed.

**Try and measure, do not assume.**

6. **`deps.optimizer.ssr.include` listing the Effect packages,** in `configs/test/base.ts`. It is
   the only documented mechanism that attacks the measured problem — "every file re-imports Effect" —
   at its root, by bundling those imports once, and it shares no mutable module state, so it cannot
   reproduce the `isolate: false` failure. Highest expected value of anything in §3.
7. **`experimental.fsModuleCache: true`, and `NODE_COMPILE_CACHE`.** Both free, both isolation-safe.
   The v4 guide's own caveat is that the gain shrinks for full suites because parallelisation already
   hides transform cost — so expect this to help local iteration much more than CI, and expect CI to
   need the cache persisted between runs.
8. **`pool: 'threads'`.** Isolation-neutral, one line. But `'forks'` is the v4 default specifically
   for robustness against hanging processes and segfaults, which is a live concern for a suite that
   spawns real `git` and real agent binaries. Revert on the first flake.

**Do not adopt.**

9. **A GritQL plugin that counts anything.** Measured impossible in Biome 2.5.11 (§1), and the
   failure mode is silent wrong counts, which is worse than no rule.
10. **CodSpeed CPU simulation.** Its own docs exclude system calls from the measurement; this suite is
    60–75% syscall wait. It would report a flat line while the suite doubled. Its plugin also only
    applies in `benchmark` mode, so it cannot see the 1640 existing tests.
11. **CodSpeed Walltime on Macro Runners.** Measures the right thing, but needs `bench()` wrappers
    around subprocess flows, warns against parallel benchmark processes, and bills metered minutes.
    Revisit only if a small named set of end-to-end flows becomes the thing worth guarding.
12. **`--shard` via Turborepo passthrough args.** Documented to bust the cache for _every_ task
    (`turbo build -- --arg=value` misses cache on all tasks). If sharding is ever wanted, it has to
    come with a root `//#test` task, which trades away per-package caching deliberately rather than
    by accident.
13. **`fileParallelism: false` suite-wide.** It removes exactly the overlap that a 60–75%-idle suite
    depends on. Legitimate only per-project, for genuinely contended fixtures — which is precisely
    how Effect uses it.
14. **Datadog Test Optimization as a gate.** PR Gates has six rule types and none of them is duration;
    its own regression bar is 5× the mean; and its documented mitigation for Vitest overhead is
    disabling isolation. Reconsider only if per-test flake history is wanted for its own sake.

**Flagged as unverified.**

- Whether the coverage reporter under `--merge-reports` yields correct combined coverage across
  shards — the v4 coverage guide is silent on merging. Moot while there is no coverage gate.
- Whether `@codspeed/vitest-plugin@5.7.1`'s `vite: "^4.2.0 || ^5.0.0 || ^6.0.0 || ^7.0.0"` peer range
  is enforced or merely warned about against this repo's resolved `vite@8.2.2`. Only matters if
  recommendation 11 is ever revisited.
- The actual magnitude of every §3 speed-up. None was measured here. Each must be validated with the
  paired method in recommendation 4 before being called an improvement — the same standard the 14s–56s
  spread imposes on any other performance claim in this repo.
