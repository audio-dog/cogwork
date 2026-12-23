# The deletion list of the packages, part 2

Part of [the deletion list of the CLI, the contracts and the Harness packages](deletion-packages.md).

## The dependencies of the CLI

The dependencies of `apps/cli/package.json` that stay. The rows about the dependencies that go are with
the features that remove their last user.

<!-- decisions:rows RD-1938, RD-1939, RD-1940, RD-1942, RD-1943, RD-1944 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-1938** (decision, shared, proof: structure-check) `@cogwork/contracts`, `@cogwork/engine`, `effect` | Stay | CS-06 | 31 and 24 files. · Reason: Dependencies of `apps/cli/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-1.md)
- **RD-1939** (decision, shared, proof: structure-check) `@cogwork/process-diagnostics` | Stays | DL-15 (inferred) | `process-profile-ipc.ts`, `node-fs.ts`. · Reason: Dependencies of `apps/cli/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-1.md)
- **RD-1940** (decision, shared, proof: structure-check) `@effect/platform-node` | Stays | CS-06 | `main.ts`, `rpc.ts`, `node-fs.ts`, `node-http.ts`. · Reason: Dependencies of `apps/cli/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-1.md)
- **RD-1942** (decision, shared, proof: structure-check) `@modelcontextprotocol/sdk` | Stays | DL-15 | `mcp-oauth-login.ts`, `notion-login.ts`. · Reason: Dependencies of `apps/cli/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-1.md)
- **RD-1943** (decision, shared, proof: structure-check) `@effect/opentelemetry`, three `@opentelemetry/exporter-*-otlp-http`, `sdk-logs`, `sdk-metrics`, `sdk-trace` | Stay | DL-15 (inferred) | `telemetry.ts`. · Reason: Dependencies of `apps/cli/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-1.md)
- **RD-1944** (decision, shared, proof: structure-check) `@opentelemetry/api`, `@opentelemetry/resources` | Stay | — | No import in `apps/cli`. Knip in CI checks them (CS-24). · Reason: Dependencies of `apps/cli/package.json` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-1.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The package of the Scenarios

The files of `packages/scenarios` that stay. The two files that name the old fake CLIs or the old
renderer are with the features that replace them.

<!-- decisions:rows RD-2005, RD-2006, RD-2007, RD-2009, RD-2010, RD-2011, RD-2012, RD-2013 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-2005** (decision, shared, proof: structure-check) `playwright.config.mjs` | 12 | Kept | same | — · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2006** (decision, shared, proof: structure-check) `vitest.config.ts` | 1 | Kept | same | — · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2007** (decision, shared, proof: structure-check) `src/cogwork.mjs` | 39 | Kept | same | — | The Playwright fixture that starts one instance. · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2009** (decision, shared, proof: structure-check) `src/open.mjs` | 86 | Kept | same | — | It keeps one instance open with a debug port. · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2010** (decision, shared, proof: structure-check) `src/proof.ts` | 156 | Kept | same | — · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2011** (decision, shared, proof: structure-check) `src/prove-reporter.mjs` | 37 | Kept | same | — · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2012** (decision, shared, proof: structure-check) `src/prove.mjs` | 107 | Kept | same | — · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2013** (decision, shared, proof: structure-check) `src/desktop-writes-cache-data-to-cache-folder.scenario.mjs` | 21 | Kept | same | DF-03 (inferred) | The three cache locations that it reads stay. · Reason: `packages/scenarios` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The performance campaign

The scripts of `configs/sensor` that measure the daemon.

<!-- decisions:rows RD-2016, RD-2018, RD-2019 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-2016** (decision, shared, proof: structure-check) `perf-campaign-context.mjs` | 21 | Kept | same | DL-15 (inferred) · Reason: `configs/sensor` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2018** (decision, shared, proof: structure-check) `perf-campaign.mjs` | 285 | Kept | same | DL-15 (inferred) | It calls `cogwork limits` and `cogwork scheduling`, which stay (WM-50). · Reason: `configs/sensor` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2019** (decision, shared, proof: structure-check) `process-pressure-sampler.mjs` | 196 | Kept | same | DL-15 (inferred) | It finds the daemon by the text `apps/cli/src/main.ts daemon`. · Reason: `configs/sensor` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The scripts of the repository

The hooks and the setup commands of `scripts/`.

<!-- decisions:rows RD-2020, RD-2021, RD-2022, RD-2023, RD-2025, RD-2026 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-2020** (decision, shared, proof: structure-check) `check-file-tokens.mjs` | 56 | Kept | same | — | The commit hook for the size of a file. · Reason: `scripts/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2021** (decision, shared, proof: structure-check) `claude-worktree-setup.mjs` | 69 | Kept | same | — | A Claude Code hook of this repository. · Reason: `scripts/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2022** (decision, shared, proof: structure-check) `format-edited-files.mjs` | 90 | Kept | same | — | A format hook for Codex and Cursor. · Reason: `scripts/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2023** (decision, shared, proof: structure-check) `install-commit-hook.mjs` | 34 | Kept | same | — · Reason: `scripts/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2025** (decision, shared, proof: structure-check) `setup-worktree.mjs` | 83 | Kept | same | — | The Worktree setup command of this repository. · Reason: `scripts/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2026** (decision, shared, proof: structure-check) `vendor.mjs` | 55 | Kept | same | — | It gets the reference repositories into `.repos/`. · Reason: `scripts/` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
