# Rework deletion list: the engine, vendors, the daemon and the rest, part 2

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## Shared utilities

| File                   | Lines | Verdict | Target | Decision         | Note                                                                                                       |
| ---------------------- | ----- | ------- | ------ | ---------------- | ---------------------------------------------------------------------------------------------------------- |
| `time.ts`              | 8     | Deleted | —      | CS-10 (inferred) | `isoMillis` moves into `request-budget` and `day` into `scheduler`. A module has no file of mixed helpers. |
| `json-event-stream.ts` | 119   | Kept    | `mcp`  | CS-12 (inferred) | Two vendor modules and the MCP server check read a reply stream with it.                                   |
| `cooldown.ts`          | 96    | Deleted | —      | DL-16            | Nothing replaces it. It has no production importer.                                                        |

## `testing`

| File                                          | Lines | Verdict  | Target    | Decision                | Note                                                                                               |
| --------------------------------------------- | ----- | -------- | --------- | ----------------------- | -------------------------------------------------------------------------------------------------- |
| `testing/engine-test-layer.ts`                | 57    | Reworked | `testing` | SS-58 (inferred)        | The Run ledger, Run recorder and Session store layers go.                                          |
| `testing/git-invocation-counting.ts`          | 103   | Reworked | `testing` | SP-06, GC-15 (inferred) | It counts the `Git` calls. The calls that go leave the counter.                                    |
| `testing/harness-probe-layer.ts`              | 37    | Reworked | `testing` | DL-08 (inferred)        | The Context assembler double goes.                                                                 |
| `testing/log-probe.ts`                        | 36    | Kept     | `testing` | CS-11                   | A log probe.                                                                                       |
| `testing/provider-request-counting.ts`        | 18    | Kept     | `testing` | CS-11                   | A fetch double that counts requests.                                                               |
| `testing/request-caller.ts`                   | 5     | Kept     | `testing` | CS-11                   | The `run-critical` caller for a test.                                                              |
| `testing/scripted-adapter.ts`                 | 91    | Deleted  | —         | DL-01, TO-04 (inferred) | Only tests of the provider runner, the external Harness runtime and the subagent runner import it. |
| `testing/temporary-control-store.ts`          | 18    | Kept     | `testing` | CS-11                   | A Control store in a temporary folder.                                                             |
| `scripted-source.ts`                          | 44    | Kept     | `testing` | CS-11                   | A scripted Trigger source. Only a fixtures file and tests use it.                                  |
| `daemon-composition-slack-review-fixtures.ts` | 328   | Deleted  | —         | DL-07, WM-08            | A fixtures file with a verdict that is different from `daemon.ts`. The Slack review template goes. |

## The package entry

| File       | Lines | Verdict  | Target        | Decision | Note                                                           |
| ---------- | ----- | -------- | ------------- | -------- | -------------------------------------------------------------- |
| `index.ts` | 58    | Reworked | package entry | CS-24    | It stays at `src/index.ts` and exports only what a host needs. |

## `packages/engine/plugins/`

| Path                      | Goes                                                                                                  | Stays                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `catalog.json`            | Nothing.                                                                                              | The six entries (DL-09).                                                   |
| `bundles/github/`         | The `tools.read` list of 26 names in `mcp/github.json` (AM-01).                                       | The MCP server with its `secret`, and the skill `github-review` (DL-09).   |
| `bundles/linear/`         | The `tools.read` list of 35 names (AM-01). The `rules` contribution `rules/linear-issues.md` (DL-08). | The MCP server with its `secret`, and the Linear Connection (DL-09).       |
| `bundles/granola/`        | The `tools.read` list of 10 names (AM-01).                                                            | The MCP server and the Granola Connection (DL-09).                         |
| `bundles/slack/`          | The `tools.read` list of 12 names (AM-01).                                                            | The MCP server and the Slack Connection (DL-09).                           |
| `bundles/notion/`         | The `tools.read` list of 8 names (AM-01).                                                             | The MCP server, its `reads` key and the Notion Connection (DL-09).         |
| `bundles/magic-patterns/` | The `tools.read` list of 19 names (AM-01).                                                            | The MCP server, its `reads` key and the Magic Patterns Connection (DL-09). |

No bundle has a `subagent` contribution. No bundle has a `write` list.

## `packages/engine/operating-instructions/`

The package mechanism goes (WM-23). The text stays: it becomes the body of a template, and a long procedure becomes a Skill file in the engine package (CS-19).

| Folder                     | Files | Lines | New place of the text                                                                                                  | Text that goes |
| -------------------------- | ----- | ----- | ---------------------------------------------------------------------------------------------------------------------- | -------------- |
| `triage-agent/`            | 3     | 494   | The Triage template.                                                                                                   | —              |
| `implement-agent/`         | 2     | 211   | The Implement template.                                                                                                | A, B and C.    |
| `follow-up-agent/`         | 1     | 148   | The Follow-up template.                                                                                                | A, B and D.    |
| `stacked-implement-agent/` | 2     | 226   | The Stacked implement template.                                                                                        | A, B and C.    |
| `stacked-follow-up-agent/` | 3     | 220   | The Stacked follow-up template.                                                                                        | A, B and D.    |
| `shared/`                  | 2     | 228   | `stack-rules` becomes the stack procedure Skill (TO-11, SP-A6). `test-value` goes into the four templates that use it. | —              |

- A: the rule "install with the `worktree-setup` tool" (SP-07).
- B: the `GH_TOKEN` sentence (SP-17), and each sentence that names a deny rule or a blocked push (SP-06).
- C: the `remaining-work` question and its `create-issue` action (ADR 0047, TO-02).
- D: the sentence "a sandbox limit, not a pass and not a fail" (SP-06).

## Other parts of the package

`packages/engine/drizzle/` does not exist. `drizzle.config.ts` stays, and its schema path changes when `control-store-schema.ts` moves.

| Folder                    | Verdict | Decision | Note                                                                  |
| ------------------------- | ------- | -------- | --------------------------------------------------------------------- |
| `packages/engine/replay/` | Deleted | DL-14    | The fixture of the Replay runner and its README. Nothing replaces it. |

## The `dependencies` of `packages/engine/package.json`

"Importers" are the files of `packages/engine/src` that import the package, tests included.

| Dependency                           | Importers today                                                                          | Verdict                                                                                                                        | Decision            |
| ------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| `@cogwork/contracts`                 | 343 files                                                                                | Stays                                                                                                                          | CS-05               |
| `effect`                             | 454 files                                                                                | Stays                                                                                                                          | CS-24 (inferred)    |
| `@effect/sql-sqlite-node`            | `control-store.ts`, `daemon-engine.ts`                                                   | Stays                                                                                                                          | SS-11, SS-12        |
| `drizzle-kit`                        | `sqlite-schema.ts`, 1 fixtures file, 1 test, and `drizzle.config.ts`                     | Stays                                                                                                                          | SS-12               |
| `drizzle-orm`                        | `control-store-schema.ts`                                                                | Stays                                                                                                                          | SS-12               |
| `proper-lockfile`                    | `control-store-boot.ts`, 1 test                                                          | Stays                                                                                                                          | DF-01 (inferred)    |
| `@linear/sdk`                        | 5 files of `linear/`                                                                     | Stays                                                                                                                          | CS-11               |
| `@tanstack/ai`                       | 31 files                                                                                 | The Knip check decides: each importer of today is deleted, loses its TanStack wrapper (TO-21), or moves to `packages/harness`. | TO-12, TO-21, CS-24 |
| `@tanstack/ai-harness`               | None                                                                                     | Moves to `packages/harness`. No file of the engine imports it today.                                                           | CS-01 (inferred)    |
| `@tanstack/ai-persistence`           | `session-store.ts`, `interrupt-store.ts`, `provider-runner.ts`, 3 test or fixtures files | Stays for the `LogStore` and the `SessionIndexStore` of `thread-store`                                                         | SS-10               |
| `@tanstack/ai-anthropic`             | `provider-adapter.ts`                                                                    | Goes                                                                                                                           | DL-01               |
| `@tanstack/ai-openai`                | `provider-adapter.ts`                                                                    | Goes                                                                                                                           | DL-01               |
| `@tanstack/ai-gemini`                | `provider-adapter.ts`                                                                    | Goes                                                                                                                           | DL-01               |
| `@tanstack/ai-effect`                | None                                                                                     | Goes                                                                                                                           | DL-01               |
| `@tanstack/ai-sandbox`               | 21 files of the external Harness runtime, `tools/` and the Run plan                      | Goes                                                                                                                           | DL-02               |
| `@tanstack/ai-sandbox-local-process` | 6 files of the external Harness runtime, the provider runner and `tools/`                | Goes                                                                                                                           | DL-02               |
| `@tanstack/ai-skills`                | `run-plan-skill-source.ts`                                                               | Goes                                                                                                                           | DL-02               |
| `@vscode/ripgrep`                    | `tools/owned-tools-search.ts`                                                            | Goes                                                                                                                           | DL-01               |
| `ignore`                             | `tools/owned-tools-search.ts`                                                            | Goes                                                                                                                           | DL-01               |
| `@noble/hashes`                      | `tools/file-diff-git.ts`, its only importer                                              | Goes                                                                                                                           | GC-45 (inferred)    |
| `yaml`                               | `subagent-file.ts`, which goes                                                           | Stays if `workflows` reads the YAML front matter of a Workflow document with it (WM-20). The Knip check decides.               | DL-08, WM-20, CS-24 |
