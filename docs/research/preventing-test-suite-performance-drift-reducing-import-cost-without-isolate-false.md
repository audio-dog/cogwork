## 3. Reducing import cost without `isolate: false`

`isolate: false` is rejected: at `--maxWorkers=4` it deterministically fails, because a shared
registry leaks `vi.mock` registrations, `vi.stubGlobal` values and Effect `Context.Reference`
memoised defaults — and it is not even faster there. The property to test each alternative against
is therefore exactly one question: **does it share mutable module state across test files?**

First, a correction that matters before anything else: **`poolOptions` no longer exists in Vitest 4.**
The v4 migration notes record `poolOptions.forks.singleFork` → `maxWorkers: 1, isolate: false`,
`poolOptions.threads.singleThread` → `maxWorkers: 1, isolate: false`, `poolOptions.*.isolate` → the
top-level `isolate`, `maxThreads`/`maxForks` → `maxWorkers`, `minWorkers` removed entirely, and
`VITEST_MAX_THREADS`/`VITEST_MAX_FORKS` → `VITEST_MAX_WORKERS`
([v4 migration](https://v4.vitest.dev/guide/migration)). Confirmed against the installed package:
`singleThread` and `singleFork` appear nowhere in `vitest@4.1.11`'s shipped types or code. So
`singleThread`/`singleFork` are **not options to evaluate — they are spellings of the rejected
setting.** Anything that reaches them reaches `isolate: false`.

| Mechanism | Shares mutable module state across files? | Effect on import cost | Verdict |
| --- | --- | --- | --- |
| `pool: 'threads'` (from the v4 default `'forks'`) | **No.** Each test file gets its own `Worker`; isolation is unchanged. | "may be slightly slower than `pool: 'threads'` in larger projects" — the gain is process-spawn overhead, not module re-import. Each worker still re-imports Effect per file. | Safe. Try it; expect a modest win. `'forks'` is the default because it "is better for compatibility issues (hanging process and segfaults)" — a real consideration for a suite that spawns real `git` and real agent binaries. |
| `singleThread` / `singleFork` | **Yes** — they *are* `isolate: false` in v4. | n/a | Rejected by definition. |
| `fileParallelism: false` | **No.** Files still run in isolated environments, just one at a time. | Improves *startup* time only. Catastrophic for a wait-bound suite: 60–75% idle time stops overlapping. | Do not use suite-wide. Legitimate per-project, for suites that must not compete (Effect does exactly this, §5). |
| `experimental.fsModuleCache: true` | **No.** It caches *transformed module text* on disk, not live module instances. Each file still evaluates its own module graph. | The one mechanism aimed squarely at import cost. JSDoc: "Enable caching of modules on the file system between reruns." The v4 guide measures a >900-module single file at 8.75s first run (transform 4.02s, import 5.52s) → 5.90s second run (transform 842ms, import 2.35s). | **The best-fit candidate.** Caveats stated in the same guide: the gain "is most noticeable when rerunning a small number of tests that depend on a large module graph. For full test suites, parallelization already mitigates the cost" — so it helps local iteration much more than a cold CI run, and CI would need the cache directory persisted. `experimental`, so pin behaviour with a test. |
| `NODE_COMPILE_CACHE` | **No.** V8 bytecode cache, per-process. | Cuts compile, not transform or evaluation. Documented as "Disabled automatically when using the `v8` coverage provider". | Free; try it. |
| `deps.optimizer` (`.ssr` for `node` environments; `.web` was renamed `.client` in v4) | **No.** It changes how dependencies are *built*, not how modules are shared. | Vitest "bundles external libraries listed in the `include` option into single files using esbuild… By bundling them into one file we can save a lot of time", and the docs say plainly that with "a lot of tests, this might improve their performance" ([deps](https://vitest.dev/config/deps)). This is the most direct answer to "every file re-imports Effect": bundle Effect once. | **Highest-value safe experiment.** Requires explicitly listing Effect packages in `optimizer.ssr.include`. Note Effect's own root config does the opposite for one native module — `optimizeDeps: { exclude: ["bun:sqlite"] }` (`.repos/effect/vitest.config.ts:58-60`) — so expect per-package exceptions. |
| `server.deps.inline` | **No.** It forces a dependency through Vite's transform pipeline instead of being externalised. | Usually *increases* cost — it adds transform work. It is a correctness tool (ESM/CJS interop), not a speed tool. | Not a lever for this problem. |
| `test.projects` in one root config vs one Vitest process per package | **No.** Projects are a *scheduling* construct. Isolation is still per-file, and each project can set its own `isolate`, `pool` and `environment`. | The real win is one Vite server and one scheduler instead of N (§4), not fewer imports. | Structurally the most valuable change available — see §4. |
| `test.dir` | No. | Speeds file *discovery* only. Already effectively bounded by `include: ["src/**/*.test.{ts,tsx}"]` (`configs/test/base.ts`). | No further gain. |

The honest summary: nothing except sharing a module registry removes the per-file re-import of
Effect, and sharing the registry is what broke. What is available is making each import *cheaper* —
`deps.optimizer` bundling Effect, `fsModuleCache` persisting transforms, `NODE_COMPILE_CACHE`
persisting bytecode — and making the machine spend its idle time better (§4). Treat any claimed
speed-up as unverified until measured with the paired method in §2.
