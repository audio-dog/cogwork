## 5. Prior art: what is actually committed

### Effect (`.repos/effect`, read at this worktree's vendored HEAD)

Present:

- **One root `projects` config, ~35 projects, one scheduler** (`vitest.config.ts:89-195`), with a
  shared base merged into each (`shared`, `:57-87`).
- **Global concurrency on by default**: `sequence: { concurrent: true }` in the shared config
  (`vitest.config.ts:76-78`). This is notable because Vitest's own default is the opposite —
  `sequence.concurrent` is documented `@default false` in the installed types. Effect opts the whole
  monorepo into concurrent tests and opts _out_ per project.
- **Per-project opt-outs for contended suites.** `cluster-integration` sets
  `sequence: { concurrent: false }`, `retry: 0` and `testTimeout: 60_000`
  (`vitest.config.ts:141-150`); `@effect/sql-mysql2` sets `fileParallelism: false` and
  `sequence: { groupOrder: 1 }` — but only under Deno with integration tests on, with the committed
  reason "MySQL starts a fresh container per integration test suite, so avoid competing with the
  other container-backed projects on Deno CI runners" (`vitest.config.ts:163-179`).
- **Runtime gating instead of skipping**: `isBun`/`isDeno`/`isNode` and env flags
  (`EFFECT_INTEGRATION_TESTS`, `EFFECT_CLUSTER_TESTS`) exclude whole projects and the
  `*.integration.test.ts` glob from the default run (`vitest.config.ts:5-12,41-55`).
- **A `--shard 1/2` × `{Node, Deno}` CI matrix with `fail-fast: false`**, container images
  pre-pulled in parallel before install, and **`timeout-minutes: 10` on every single job** —
  lint, types, build, bundle, test, doctest, circular, all of them
  (`.github/workflows/check.yml:21,33,46,61,79,116,157,172,186,205`).
- **A bundle-size gate that is genuinely base-vs-head**: check out the base ref into `base/`, build
  both in parallel (`pnpm build & cd base && pnpm install && pnpm build & wait`), then
  `node ./packages/tools/bundle/src/bin.ts compare --base-dir base/packages/tools/bundle/fixtures`
  (`.github/workflows/check.yml:74-107`). This is the pattern worth copying — the shape, not the
  metric.
- **Two committed performance harnesses with real statistics.** `pnpm runtimeperf-compare` and
  `pnpm typeperf-compare` (`.repos/effect/package.json`) each create detached git worktrees for
  `--base` and `--head`, symlink `node_modules` in, and measure both
  (`packages/effect/runtimeperf/compare.mts:63-91`). The decision procedure is a **bootstrap
  confidence interval on the median log-ratio of paired observations**: 10,000 resamples, a fixed
  seed (`0x5eed1234`) for reproducibility, and a three-way verdict —
  `improvement` when the high ratio is below `1 - minImprovementPercent/100` (default 2%),
  `regression` when the low ratio exceeds `1 + maxRegressionPercent/100` (default 5%), otherwise
  **`inconclusive`** (`packages/effect/runtimeperf/stats.mts:61-131`). There is a
  `--fail-on-regression` flag (`compare.mts:42`).

Conspicuously absent:

- **No timing budget for the test suite.** No assertion anywhere on suite duration; the only limits
  are `timeout-minutes: 10` per job and `testTimeout` on individual container-backed suites.
- **No lint rule guarding test-suite speed.** `.oxlintrc.json` has nothing of the kind, and no test
  asserts on durations.
- **`runtimeperf` and `typeperf` are wired into no workflow whatsoever** — `grep -rn
  "runtimeperf\|typeperf" .github/` returns nothing. Effect built a rigorous, noise-robust regression
  detector with a `--fail-on-regression` flag and then left it as a manual, developer-invoked tool.
  Even the repo with the best machinery does not run it automatically.
- **The perf harnesses measure product code, not the test suite.** They benchmark Schema decode
  paths and type-checking time, not `vitest run`.

### Vitest itself (`vitest-dev/vitest`, `.github/workflows/ci.yml`)

Present: `timeout-minutes: 10` on lint and **30 on test**; a `changed` job using
`tj-actions/changed-files` whose `should_skip` output short-circuits the whole test matrix when only
docs/markdown changed; a matrix that splits by _suite_ rather than by shard —
`suite: [unit, e2e, coverage]` — with a committed rationale: "Split the heavy e2e and coverage suites
onto their own runners so they run in parallel with the unit suite instead of sequentially on a
single machine"; `fail-fast: false`; a `changed`→`test` gate; and a `PNPM_CONFIG_TRUST_LOCKFILE: true`
env with a comment quantifying the saving ("~15-20s on every job") and one job overriding it to
verify the lockfile once per run. Absent: **no `--shard`** (the tool that documents sharding does not
shard its own suite), no perf job, no timing budget, no speed lint rule.

### Vite (`vitejs/vite`, `.github/workflows/ci.yml`)

Present: `timeout-minutes: 20` on the build-and-test matrix, `10` on lint; a `changed` job feeding
`test-passed`/`test-failed` aggregation jobs; the suite split into named steps (`Test unit`,
`Test serve`, `Test serve (bundled dev)`, `Test build`). Absent: no sharding, no perf job, no timing
budget, no speed lint rule.

### Biome (`biomejs/biome`)

Present: **a dedicated `benchmark.yml` workflow** — the most elaborate perf CI of any repo surveyed.
It is gated by `dorny/paths-filter` with 14 per-subsystem filter groups (js, json, yaml, css, html,
graphql, markdown, grit, tailwind, configuration, manifests, module_graph, service, console), each
mapping specific crate paths to a benchmark job, so a PR touching only the CSS formatter runs only
the CSS benchmarks; `workflow_dispatch` and `merge_group` force all groups on. Each job runs on
`depot-ubuntu-24.04-arm-16` (dedicated, 16-core) and invokes
`CodSpeedHQ/action@…v4.19.1` with `mode: simulation` and `cargo codspeed run`, with
`timeout-minutes: 20` on compile and `50` on the benchmark run, and `CARGO_BUILD_JOBS: 3` carrying
the comment "Default is 4 (equals to the vCPU count of the runner), which leads OOM on cargo build"
— an explicit, committed acknowledgement that matching job parallelism to vCPU count breaks things.
Absent, and this is the important part: **Biome benchmarks its product, not its test suite.** Its
`pull_request.yml` `Test` job runs a plain `cargo test --workspace --features=js_plugin` with
**`timeout-minutes` appearing zero times in the entire file** — no ceiling at all on its own test
suite. No sharding, no timing budget, no speed lint rule.

### Turborepo (`vercel/turborepo`)

Present: `timeout-minutes` on **every** job (15 for JS packages and validation, 25 for the Rust
matrix, with an additional `timeout-minutes: 20` on the test _step_ inside it); a
`shard: [1, 2]` × 3-OS matrix for Rust tests; sharding delivered as a **passthrough arg**
(`turbo run test --filter=turborepo-crates … -- --partition hash:${{ matrix.shard }}/2`) with a
committed comment noting "The nextest invocation (and its excludes) lives in turbo.json"; and
`--affected --filter="./packages/*"` for the JS package tests, i.e. the changed-package selection
from §4 in production use. Absent: no perf CI job, no timing budget for the test suite, no speed lint
rule — and no acknowledgement in the workflows that the passthrough-arg sharding busts the cache
their own docs warn about.

**The pattern across all five:** every repo bounds test time with `timeout-minutes` and narrows _what
runs_ (changed-files gates, path filters, `--affected`, per-suite matrices). Not one commits a timing
budget for its own test suite, and not one has a lint rule or test that guards test-suite speed. The
only rigorous regression statistics in the set (Effect's) are applied to product code and run
manually.
