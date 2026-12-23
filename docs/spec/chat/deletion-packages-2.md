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

<!-- decisions:rows RD-2005, RD-2006, RD-2007, RD-2009, RD-2010, RD-2011, RD-2012, RD-2013, AS-7604 -->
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
- **AS-7604** (assumption, open, shared, proof: structure-check) RD-2007 keeps the fixture `packages/scenarios/src/cogwork.mjs` with no change of behaviour and names no decision that touches it. TS-23 and FG-06 change that fixture: a Scenario names a Recording and puts its result into it. The verdict "Kept" of the rework deletion list says that the job of a file stays, and that the rework deletes nothing of it. A build ticket that builds a different row can change the file. The structure check of a row with the verdict "Kept" proves that the file is at its target, and it compares no content. This applies to each row of the list with that verdict. The other choice: a ticket changes a file with the verdict "Kept" only after its row gets the verdict "Reworked". · Reason: The list describes the code of `main` at `533cd4dee`, and `—` in a row says that no decision touched the file then. FG-06 names a call of this fixture, `cogwork.scriptTurn`, and TS-23 changes what it does. In the column "Target", "same" says that the file stays in its package, not that its content stays.
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The performance campaign

The scripts of `configs/sensor` that measure the daemon.

<!-- decisions:rows RD-2016, RD-2018, RD-2019, AS-7602, AS-7603 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RD-2016** (decision, shared, proof: structure-check) `perf-campaign-context.mjs` | 21 | Kept | same | DL-15 (inferred) · Reason: `configs/sensor` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2018** (decision, shared, proof: structure-check) `perf-campaign.mjs` | 285 | Kept | same | DL-15 (inferred) | It calls `cogwork limits` and `cogwork scheduling`, which stay (WM-50). · Reason: `configs/sensor` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **RD-2019** (decision, shared, proof: structure-check) `process-pressure-sampler.mjs` | 196 | Kept | same | DL-15 (inferred) | It finds the daemon by the text `apps/cli/src/main.ts daemon`. · Reason: `configs/sensor` · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/spec/rework-deletion-list-harness-packages-2.md)
- **AS-7602** (assumption, open, shared, proof: structure-check) RD-2018 keeps `perf-campaign.mjs` with no change of behaviour. The command `preflight` of the script writes the value `profiling` into `window-preferences.json`, and SET-23 and RD-1020 delete that file. The build ticket that deletes the file also changes the script. `preflight` writes the setting "Profiling" (AS-7401) into the Settings file of the machine, `settings.jsonc` at the root of the Data folder: on with `--profile`, and off without it. It keeps each other key and each comment of the file. The path of the folder `desktop` goes from `perf-campaign-context.mjs` (RD-2016), because no script uses it then. The other choice: the option `--profile` goes, and a person changes "Profiling" in the app before a campaign. · Reason: DL-15 keeps the performance sensor, so a diagnostic campaign keeps its profile. Without the change, the script writes a file that the app does not read, and it shows no error. SET-02: a person can edit the Settings file by hand, and `preflight` runs while no daemon runs. CS-32: the ticket that replaces a system changes its users in the same change. Read in source: `configs/sensor/perf-campaign.mjs` is the only script that uses the folder `desktop`.
- **AS-7603** (assumption, open, shared, proof: structure-check) RD-2018 keeps `perf-campaign.mjs` because it calls `cogwork limits` and `cogwork scheduling`, "which stay". MA-Q17 removes `cogwork limits`, and `cogwork scheduling` stays (RD-138). The build ticket that removes `cogwork limits` also changes the script. The script reads and writes the limits in the Settings file of the machine, with the keys `workflows.concurrentRuns` and `workflows.concurrentRunsPerProject` (AS-7007). At the end of a campaign, also after Ctrl+C, it puts the earlier values back, and it removes a key that the file did not have. When the maintainer rejects MA-Q17, RD-2018 applies as it is. The other choice: `cogwork limits` stays, only for the script. · Reason: RD-116 and RD-535 leave the limits to the Workflows spec, and MA-Q17 is its answer, so the reason of RD-2018 is not true for `cogwork limits`. Without the change, the script stops at its first step: it reads the limits before the first window. SET-15: the daemon applies a change of the file with no restart, so the script needs no command. CS-32: the ticket that replaces a system changes its users in the same change.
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
