## 4. Sharding, and the Turborepo-vs-one-scheduler tension

### `--shard`

`--shard=<index>/<count>` splits **test files**, not test cases: "If you've got 1000 test files, the
`--shard=1/4` option will run 250 test files, no matter how many test cases individual files have."
It cannot be combined with `--watch`. The documented CI shape is `--reporter=blob --shard=i/n` on
each machine, upload `.vitest-reports/*` (and `.vitest-attachments/**` if `context.annotate` is
used) as artifacts, then a dependent job downloads all of them with `merge-multiple: true` and runs
`vitest --merge-reports`, which "Merges every blob report located in the specified folder
(`.vitest-reports` by default). You can use any reporters with this command (except `blob`)"
(v4 docs source, `docs/guide/improving-performance.md` and `docs/guide/cli.md` at tag `v4.1.11`).

Two facts that bear directly on the 4-vCPU problem:

- **Reporting merges cleanly; coverage does not have a documented merge path.** The v4 coverage guide
  contains no mention of merging, sharding, or `--merge-reports`. `--changed` interacts with coverage
  ("When used with code coverage the report will contain only the files that were related to the
  changes") and `--coverage.changed` exists, but there is no documented mechanism for combining
  coverage across shards. **Unverified:** whether running the coverage reporter under
  `--merge-reports` produces correct combined coverage. This repo has no coverage gate, so it is
  moot today.
- **Sharding is documented as a fix for main-thread contention, with an explicit worker arithmetic.**
  "Vitest will run only a single Vite server in its main thread… In a high CPU-count machine the main
  thread can become a bottleneck." The worked example: "Example for splitting tests on 32 CPU to 4
  shards. As each process needs 1 main thread, there's 7 threads for test runners (1+7)*4 = 32", i.e.
  `VITEST_MAX_WORKERS=7 vitest run --reporter=blob --shard=i/4`. **That arithmetic is the direct
  diagnosis of this repo's CI.** Eight packages each running `vitest run` on 4 vCPU means eight main
  threads before a single test executes.

### The oversubscription is worse than "N pools"

`turbo run` has **`--concurrency` default `10`**
([turbo run](https://turborepo.dev/docs/reference/run)). Nothing in `turbo.json` overrides it. So on
a 4-vCPU `ubuntu-latest` runner, `pnpm test` is permitted to start all eight package `test` tasks at
once — eight Vite main threads plus each pool's own workers — and then those processes fight over 4
cores while most of them are actually idle waiting on child processes. That is a plausible mechanical
explanation for the 14s–56s spread: the outcome depends on how the eight schedulers happen to
interleave.

### Is there a documented way to get both caching and one scheduler?

**Partly — and the honest answer is that no single documented mechanism gives both at full strength.**
Four options, each documented, with what each actually costs:

1. **`turbo run test --affected` (documented, and used upstream).** `--affected` "filters tasks to
   only packages changed on the current branch", by default equivalent to `--filter=...[main...HEAD]`,
   overridable with `TURBO_SCM_BASE` / `TURBO_SCM_HEAD`. This is exactly the "changed packages" input
   the question asks about, and Turborepo's own CI commits it:
   `turbo run check-types test build package-checks --affected --filter="./packages/*"
   --filter="!@turbo/repository" --color --env-mode=strict`
   (`vercel/turborepo`, `.github/workflows/test-js-packages.yml`). It preserves caching and shrinks
   the fleet — but it still spawns one Vitest per selected package. **Pair it with
   `--concurrency=1` or `--concurrency=2`** to stop the oversubscription: serialising the _pools_
   while each pool keeps its own internal parallelism is the cheapest structural fix available, and
   it requires no config change to Vitest at all.
2. **Sharding through Turborepo passthrough args — documented, and it destroys caching.** Turborepo's
   own Rust suite does this:
   `turbo run test --filter=turborepo-crates … -- --partition hash:${{ matrix.shard }}/2`
   (`.github/workflows/turborepo-test.yml`). But passthrough arguments are part of the **global**
   hash: "`turbo build -- --arg=value` will cause **all** tasks to miss cache when compared to either
   `turbo build` or `turbo build -- --arg=diff`"
   ([caching](https://turborepo.dev/docs/crafting-your-repository/caching)). So
   `turbo run test -- --shard=1/2` makes **every** package miss cache on **every** run. Do not do
   this to get sharding.
3. **A root task (`//#test`) running one Vitest with `projects`.** Root tasks are documented
   (`//#task-name`, invoked as `turbo run //#test`), and this repo already uses the pattern for
   `//#format-and-lint` (`turbo.json:5-9`). One Vite server, one scheduler, no oversubscription,
   and `--shard` becomes usable without passthrough-arg cache destruction. The cost is exactly what
   the question anticipates: one cache entry keyed on the whole repo's inputs, so any change anywhere
   reruns everything. `inputs` with `$TURBO_DEFAULT$` can narrow that, but not back to per-package
   granularity.
4. **Vitest's own change detection: `--changed [since]` plus `--project`.** `--changed` "Run tests
   only against changed files. If no value is provided, it will run tests against uncommitted
   changes"; `--project <name>` selects projects by name, repeatable, and supports wildcards
   (`--project=packages*`) and negation (`--project=!pattern`). Under a root `projects` config this
   gives one scheduler _and_ change-based narrowing — but the narrowing is Vitest's module-graph
   reachability, not Turborepo's content-hash caching, so unchanged work is _re-run-but-narrowed_
   rather than _skipped-because-cached_.

Plainly: **there is no documented mechanism that keeps Turborepo's per-package content-hash caching
and gives Vitest a single scheduler at the same time.** The two designs disagree about what the unit
of work is. The best documented compromise is (1) — `--affected` with a low `--concurrency` — which
keeps caching intact, keeps eight small cache entries, and bounds the pool count with one flag.
