# Rework deletion list: the Harness packages, the patches and the dependencies, part 1

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## The three old Harness packages

Each old package is deleted when its Harness moves to its new package (CS-02). A file that the new package carries is Reworked, and the target names the new package.

### `packages/claude-code/src`

| File                            | Lines | Verdict  | Target                    | Decision                          | Note                                                                                                                           |
| ------------------------------- | ----- | -------- | ------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `fixtures/fake-claude-live.mjs` | 123   | Deleted  | —                         | DL-02 (inferred)                  | Only `live-turn-patch.test.ts` starts it. That test proves the Claude Code patch, which goes.                                  |
| `fixtures/fake-claude.mjs`      | 185   | Reworked | `packages/harness-claude` | CS-02 (inferred)                  | A Scenario instance starts it as `claude`. `--version` and `auth status` stay. The turn part must follow the Claude Agent SDK. |
| `harness-native-arguments.ts`   | 78    | Deleted  | —                         | SP-06, SP-05                      | The forced sandbox, the deny rules, the Mach service and `--strict-mcp-config`.                                                |
| `harness.ts`                    | 470   | Deleted  | —                         | CS-02, DL-02, SP-05, SP-06, DL-01 | The descriptor on `@tanstack/ai-claude-code`. The version limits and the sign-in patterns are data for the new adapter.        |
| `index.ts`                      | 3     | Deleted  | —                         | CS-02                             | The entry of the old package.                                                                                                  |
| `model.ts`                      | 95    | Reworked | `packages/harness-claude` | CS-02, TO-04                      | `claudeNativeSelection` stays. `claudeModelLevels` goes with `subagent-runner.ts`.                                             |
| `models.generated.ts`           | 77    | Reworked | `packages/harness-claude` | CS-02                             | The managed model catalog. The content does not change.                                                                        |
| `../scripts/sync-models.ts`     | 178   | Reworked | `packages/harness-claude` | CS-02 (inferred)                  | It writes `models.generated.ts`. It reads the effort values from `claude --help`.                                              |

### `packages/codex-cli/src`

| File                      | Lines | Verdict  | Target                   | Decision                   | Note                                                                                                                         |
| ------------------------- | ----- | -------- | ------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `fixtures/fake-codex.mjs` | 131   | Reworked | `packages/harness-codex` | CS-02 (inferred)           | A Scenario instance starts it as `codex`. It must answer `codex app-server`.                                                 |
| `harness.ts`              | 404   | Deleted  | —                        | CS-02, DL-02, SP-06, TO-21 | The descriptor on `@tanstack/ai-codex`, with `BRIDGED_MCP_SERVER_NAME`. The Codex adapter build decides the hook trust flag. |
| `index.ts`                | 3     | Deleted  | —                        | CS-02, DL-02               | It exports the type `CodexModel` of `@tanstack/ai-codex`.                                                                    |
| `model.ts`                | 20    | Reworked | `packages/harness-codex` | CS-02, TO-04               | `codexNativeEffort` stays. `codexModelLevels` goes.                                                                          |
| `models.generated.ts`     | 56    | Reworked | `packages/harness-codex` | CS-02                      | The managed model catalog for Codex 0.154.0. The package has no sync script.                                                 |

### `packages/cursor-acp/src`

| File                             | Lines | Verdict  | Target                    | Decision                | Note                                                                                                         |
| -------------------------------- | ----- | -------- | ------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `fixtures/fake-cursor-agent.mjs` | 161   | Reworked | `packages/harness-cursor` | CS-02 (inferred), DL-02 | A Scenario instance starts it as `agent`. It speaks ACP. The new adapter uses `@cursor/sdk`.                 |
| `harness.ts`                     | 473   | Deleted  | —                         | CS-02, DL-02, SP-06     | The ACP transport, `interceptCursorTelemetry` and the usage estimate serve `agent acp`.                      |
| `index.ts`                       | 9     | Deleted  | —                         | CS-02                   | The entry of the old package.                                                                                |
| `model.ts`                       | 376   | Reworked | `packages/harness-cursor` | CS-02                   | The catalog builder and `cursorNativeModelId` stay. `cursorModelFlag` is a shell flag of `agent` and goes.   |
| `models.generated.ts`            | 1,366 | Reworked | `packages/harness-cursor` | CS-02                   | The catalog comes from `agent --list-models`. The build must compare it with the model ids of `@cursor/sdk`. |
| `../scripts/sync-models.ts`      | 154   | Reworked | `packages/harness-cursor` | CS-02 (inferred)        | It runs `agent --list-models`. Its source of models can change with `@cursor/sdk`.                           |

## The patches in `patches/`

| File                                    | Lines | Verdict | Decision     | Note                                                                         |
| --------------------------------------- | ----- | ------- | ------------ | ---------------------------------------------------------------------------- |
| `@tanstack__ai@1.12.0.patch`            | 182   | Stays   | DL-02        | The `LiveTurn` capability of `@tanstack/ai`.                                 |
| `@tanstack__ai-harness@0.8.0.patch`     | 468   | Stays   | DL-02, PO-62 | Steers go to the adapter (SS-44). Its `request` part goes when #1735 passes. |
| `@tanstack__ai-sandbox@1.7.2.patch`     | 111   | Goes    | DL-02        | The option `onStdin` of `spawnNdjson`. Only the Claude Code patch uses it.   |
| `@tanstack__ai-claude-code@1.2.0.patch` | 925   | Goes    | DL-02        | The live turn of the TanStack Claude Code adapter.                           |

The proof of the four patches is `packages/claude-code/src/live-turn-patch.test.ts`. It runs through the patched Claude Code adapter. When that patch goes, the two patches that stay need a new proof in `packages/harness-claude`. The `patchedDependencies` block of `pnpm-workspace.yaml` loses two lines.

## The `@tanstack/ai*` entries of the `pnpm-workspace.yaml` catalog

"Importers" counts the source files that are not tests and not fixtures.

| Entry                                | Verdict | Decision     | Importers and reason                                                                                                     |
| ------------------------------------ | ------- | ------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `@tanstack/ai`                       | Stays   | TO-12, DL-02 | 18 engine files. TanStack AI stays for the adapters and the session.                                                     |
| `@tanstack/ai-harness`               | Stays   | DL-02, CM-10 | 0 today; one test. The `harness` package uses its session.                                                               |
| `@tanstack/ai-persistence`           | Stays   | SS-10        | 3 engine files, and each one goes. The `LogStore` and the `SessionIndexStore` of the Thread store are its new importers. |
| `@tanstack/ai-acp`                   | Goes    | DL-02        | 1: `cursor-acp/src/harness.ts`.                                                                                          |
| `@tanstack/ai-claude-code`           | Goes    | DL-02        | 1: `claude-code/src/harness.ts`.                                                                                         |
| `@tanstack/ai-codex`                 | Goes    | DL-02        | 2: `codex-cli/src/harness.ts`, `index.ts`.                                                                               |
| `@tanstack/ai-sandbox`               | Goes    | DL-02, PO-21 | 12 engine files and the three `harness.ts` files. Each one goes by DL-01, DL-02, SP-17 or GC-45.                         |
| `@tanstack/ai-sandbox-local-process` | Goes    | DL-02        | 2 engine files: `external-harness-runtime-local-process.ts`, `tools/sandbox.ts`.                                         |
| `@tanstack/ai-skills`                | Goes    | DL-02, DL-08 | 1: engine `run-plan-skill-source.ts`.                                                                                    |
| `@tanstack/ai-anthropic`             | Goes    | DL-01        | 1: engine `provider-adapter.ts`.                                                                                         |
| `@tanstack/ai-openai`                | Goes    | DL-01        | 1: engine `provider-adapter.ts`.                                                                                         |
| `@tanstack/ai-gemini`                | Goes    | DL-01        | 1: engine `provider-adapter.ts`.                                                                                         |
| `@tanstack/ai-effect`                | Goes    | DL-01        | 0. No source file imports it.                                                                                            |

The `permissions` block of the same file loses `@tanstack/ai-sandbox` and `@tanstack/ai-skills`.

## Dependencies of `apps/cli/package.json`

| Dependency                                                                                                   | Verdict | Decision         | Importers in `apps/cli/src`                                                        |
| ------------------------------------------------------------------------------------------------------------ | ------- | ---------------- | ---------------------------------------------------------------------------------- |
| `@cogwork/claude-code`, `@cogwork/codex-cli`, `@cogwork/cursor-acp`                                          | Go      | CS-02            | `rpc.ts` only. The host then imports `harness` and the three `harness-*` packages. |
| `@cogwork/contracts`, `@cogwork/engine`, `effect`                                                            | Stay    | CS-06            | 31 and 24 files.                                                                   |
| `@cogwork/process-diagnostics`                                                                               | Stays   | DL-15 (inferred) | `process-profile-ipc.ts`, `node-fs.ts`.                                            |
| `@effect/platform-node`                                                                                      | Stays   | CS-06            | `main.ts`, `rpc.ts`, `node-fs.ts`, `node-http.ts`.                                 |
| `@effect/sql-sqlite-node`, `drizzle-orm`                                                                     | Stay    | CS-17            | `telemetry-store.ts`. The importers `ledger.ts` and `ledger-rows.ts` go (SS-58).   |
| `@modelcontextprotocol/sdk`                                                                                  | Stays   | DL-15            | `mcp-oauth-login.ts`, `notion-login.ts`.                                           |
| `@effect/opentelemetry`, three `@opentelemetry/exporter-*-otlp-http`, `sdk-logs`, `sdk-metrics`, `sdk-trace` | Stay    | DL-15 (inferred) | `telemetry.ts`.                                                                    |
| `@opentelemetry/api`, `@opentelemetry/resources`                                                             | Stay    | —                | No import in `apps/cli`. Knip in CI checks them (CS-24).                           |
| The seven `devDependencies`                                                                                  | Stay    | —                | `tsx` also starts the daemon for the desktop app in development.                   |

## Dependencies of `packages/contracts/package.json`

| Dependency                 | Verdict | Decision | Note                                                         |
| -------------------------- | ------- | -------- | ------------------------------------------------------------ |
| `effect`                   | Stays   | CS-05    | The only dependency. Each source file imports only `effect`. |
| The five `devDependencies` | Stay    | —        | Test and type configuration.                                 |

## Dependencies of the three old `package.json` files

Each file goes with its package (CS-02). The verdict says if the new package needs the dependency.

| Dependency                                   | In          | Verdict | Decision         | Importers                                                            |
| -------------------------------------------- | ----------- | ------- | ---------------- | -------------------------------------------------------------------- |
| `@cogwork/contracts`, `effect`               | all         | Stay    | CS-02            | The catalog files and `model.ts`.                                    |
| `@cogwork/engine`                            | all         | Goes    | CS-02            | An adapter package imports only `harness` and `contracts`.           |
| `@tanstack/ai`                               | all         | Stays   | TO-12            | 0 production files today; fixtures and tests only.                   |
| `@tanstack/ai-claude-code`, `-codex`, `-acp` | one each    | Go      | DL-02            | The three `harness.ts` files.                                        |
| `@tanstack/ai-sandbox`                       | all         | Goes    | DL-02            | The three `harness.ts` files.                                        |
| `@tanstack/ai-sandbox-local-process`         | all         | Goes    | DL-02            | Fixtures and tests only.                                             |
| `@agentclientprotocol/sdk`                   | cursor-acp  | Goes    | DL-02 (inferred) | `harness.ts` and the fake CLI.                                       |
| `@tanstack/ai-harness` (dev)                 | claude-code | Stays   | DL-02            | One test. It becomes a dependency of the new adapters.               |
| `@tanstack/ai-persistence` (dev)             | all         | Goes    | DL-02 (inferred) | Fixtures only. The Thread store is an engine module (CS-17).         |
| `@effect/platform-node` (dev)                | all         | Stays   | —                | `scripts/sync-models.ts` in two packages; fixtures.                  |
| `gpt-tokenizer` (dev)                        | cursor-acp  | Goes    | DL-02 (inferred) | `estimate-accuracy.test.ts`, the test of the usage estimate for ACP. |
