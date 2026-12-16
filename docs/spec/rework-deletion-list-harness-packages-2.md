# Rework deletion list: the Harness packages, the patches and the dependencies, part 2

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## `packages/process-diagnostics/src`

| File                          | Lines | Verdict | Target | Decision         | Note                                                                  |
| ----------------------------- | ----- | ------- | ------ | ---------------- | --------------------------------------------------------------------- |
| `index.ts`                    | 2     | Kept    | same   | DL-15 (inferred) | The package entry.                                                    |
| `process-profile-protocol.ts` | 33    | Kept    | same   | DL-15 (inferred) | The request and response schemas of a process profile.                |
| `process-profiler.ts`         | 230   | Kept    | same   | DL-15 (inferred) | The CPU and heap profile capture. The CLI and the desktop app use it. |
| `synchronous-file-writer.ts`  | 10    | Kept    | same   | DL-15 (inferred) |                                                                       |

## `packages/scenarios`

| File                                                         | Lines | Verdict  | Target | Decision                           | Note                                                                                     |
| ------------------------------------------------------------ | ----- | -------- | ------ | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `playwright.config.mjs`                                      | 12    | Kept     | same   | —                                  |                                                                                          |
| `vitest.config.ts`                                           | 1     | Kept     | same   | —                                  |                                                                                          |
| `src/cogwork.mjs`                                            | 39    | Kept     | same   | —                                  | The Playwright fixture that starts one instance.                                         |
| `src/instance.mjs`                                           | 82    | Reworked | same   | CS-02 (inferred)                   | It holds the paths of the three fake Harness CLIs in the old packages. The paths change. |
| `src/open.mjs`                                               | 86    | Kept     | same   | —                                  | It keeps one instance open with a debug port.                                            |
| `src/proof.ts`                                               | 156   | Kept     | same   | —                                  |                                                                                          |
| `src/prove-reporter.mjs`                                     | 37    | Kept     | same   | —                                  |                                                                                          |
| `src/prove.mjs`                                              | 107   | Kept     | same   | —                                  |                                                                                          |
| `src/desktop-writes-cache-data-to-cache-folder.scenario.mjs` | 21    | Kept     | same   | DF-03 (inferred)                   | The three cache locations that it reads stay.                                            |
| `src/providers-list-fake-clis.scenario.mjs`                  | 15    | Reworked | same   | CS-07 (inferred), CS-02 (inferred) | It reads the Providers page of the old renderer and the version text of each fake CLI.   |

## `configs/sensor`

| File                                | Lines | Verdict  | Target | Decision                           | Note                                                                                          |
| ----------------------------------- | ----- | -------- | ------ | ---------------------------------- | --------------------------------------------------------------------------------------------- |
| `count-worktree-git-invocations.ts` | 131   | Reworked | same   | CS-06, CS-20, SP-07, GC-15         | It imports four CLI files and three engine files by path. Three CLI files move, and one goes. |
| `perf-campaign-context.mjs`         | 21    | Kept     | same   | DL-15 (inferred)                   |                                                                                               |
| `perf-campaign-readout.mjs`         | 311   | Reworked | same   | SS-58 (inferred), GC-45 (inferred) | Its query on the table `run_events` and the share of `sandbox.file.diff` go.                  |
| `perf-campaign.mjs`                 | 285   | Kept     | same   | DL-15 (inferred)                   | It calls `cogwork limits` and `cogwork scheduling`, which stay (WM-50).                       |
| `process-pressure-sampler.mjs`      | 196   | Kept     | same   | DL-15 (inferred)                   | It finds the daemon by the text `apps/cli/src/main.ts daemon`.                                |

## `scripts/`

| File                               | Lines | Verdict | Target | Decision         | Note                                                                                                                       |
| ---------------------------------- | ----- | ------- | ------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `check-file-tokens.mjs`            | 56    | Kept    | same   | —                | The commit hook for the size of a file.                                                                                    |
| `claude-worktree-setup.mjs`        | 69    | Kept    | same   | —                | A Claude Code hook of this repository.                                                                                     |
| `format-edited-files.mjs`          | 90    | Kept    | same   | —                | A format hook for Codex and Cursor.                                                                                        |
| `install-commit-hook.mjs`          | 34    | Kept    | same   | —                |                                                                                                                            |
| `refuse-pull-request-creation.mjs` | 80    | Deleted | —      | TO-02 (inferred) | A Codex hook. It refuses `gh pr create` with the text "The engine opens the pull request". The agent opens it after TO-02. |
| `setup-worktree.mjs`               | 83    | Kept    | same   | —                | The Worktree setup command of this repository.                                                                             |
| `vendor.mjs`                       | 55    | Kept    | same   | —                | It gets the reference repositories into `.repos/`.                                                                         |
