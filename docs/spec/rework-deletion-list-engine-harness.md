# Rework deletion list: the engine, Harness code and owned tools

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## The Harness service and the readiness files

| File                   | Lines | Verdict  | Target             | Decision                   | Note                                                                                                                                                   |
| ---------------------- | ----- | -------- | ------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `harness.ts`           | 494   | Reworked | `packages/harness` | HI-12, SP-06, TO-52, DL-03 | Becomes the contract that an adapter implements. The posture check, `structuredOutput`, the policy profile and the Run plan request go.                |
| `harness-overview.ts`  | 30    | Kept     | `harness-accounts` | HA-13 (inferred)           | Makes the state of a Harness for a client from the result of a check.                                                                                  |
| `harness-readiness.ts` | 212   | Reworked | `harness-accounts` | SET-23, HA-13              | Becomes the check of a Harness account. The read of `harness_settings` goes. The probe itself is a call of the adapter contract in `packages/harness`. |
| `session-store.ts`     | 205   | Deleted  | —                  | SS-58, CM-22 (inferred)    | The Session record and the log of `thread-store` replace it.                                                                                           |
| `interrupt-store.ts`   | 78    | Deleted  | —                  | SS-58 (inferred)           | Its only importer is `session-store.ts`. A request is two events in the log.                                                                           |
| `provider-bridge.ts`   | 68    | Deleted  | —                  | DL-01, DL-02               | Replaced by `packages/harness`.                                                                                                                        |

## The external Harness runtime

| File                                        | Lines | Verdict | Target | Decision            | Note                                                                                                 |
| ------------------------------------------- | ----- | ------- | ------ | ------------------- | ---------------------------------------------------------------------------------------------------- |
| `external-harness-runtime.ts`               | 433   | Deleted | —      | DL-02, PO-20, AM-08 | Replaced by `packages/harness`.                                                                      |
| `external-harness-runtime-events.ts`        | 102   | Deleted | —      | DL-02, GC-45        | Replaced by `packages/harness`.                                                                      |
| `external-harness-runtime-launch.ts`        | 272   | Deleted | —      | DL-02, SP-06        | Replaced by `packages/harness`. The process starts through `ChildProcessSpawner`.                    |
| `external-harness-runtime-local-process.ts` | 134   | Deleted | —      | DL-02, PO-20        | Nothing replaces it. A Run has no sandbox from Cogwork.                                              |
| `external-harness-runtime-workspace.ts`     | 178   | Deleted | —      | DL-02, SP-17        | Replaced by `packages/harness`. The secret scrub (SP row 23) is written again in `packages/harness`. |

## The provider runner

| File                  | Lines | Verdict | Target | Decision     | Note                                     |
| --------------------- | ----- | ------- | ------ | ------------ | ---------------------------------------- |
| `provider-runner.ts`  | 309   | Deleted | —      | DL-01, WM-44 | Nothing replaces it.                     |
| `provider-adapter.ts` | 81    | Deleted | —      | DL-01        | Nothing replaces it.                     |
| `provider-resolve.ts` | 53    | Deleted | —      | DL-01        | Nothing replaces it.                     |
| `providers.ts`        | 45    | Deleted | —      | DL-01        | Nothing replaces it.                     |
| `model-catalog.ts`    | 136   | Deleted | —      | DL-01, DL-16 | Nothing replaces it. No package uses it. |

## The owned tools (`tools/`)

| File                                 | Lines | Verdict | Target | Decision            | Note                                                            |
| ------------------------------------ | ----- | ------- | ------ | ------------------- | --------------------------------------------------------------- |
| `tools/index.ts`                     | 36    | Deleted | —      | DL-01, DL-16        | Nothing replaces it.                                            |
| `tools/confinement.ts`               | 30    | Deleted | —      | DL-01               | Nothing replaces it.                                            |
| `tools/errors.ts`                    | 29    | Deleted | —      | DL-01               | Nothing replaces it.                                            |
| `tools/merge-before-run-finished.ts` | 35    | Deleted | —      | DL-01               | Nothing replaces it.                                            |
| `tools/owned-tools.ts`               | 229   | Deleted | —      | DL-01               | Nothing replaces it. A Harness has its own tools.               |
| `tools/owned-tools-search.ts`        | 508   | Deleted | —      | DL-01               | Nothing replaces it.                                            |
| `tools/policy.ts`                    | 139   | Deleted | —      | DL-01, SP-06, SP-04 | Nothing replaces it. Each Harness enforces the Permission mode. |
| `tools/sandbox.ts`                   | 69    | Deleted | —      | DL-01, DL-02        | Nothing replaces it.                                            |
| `tools/file-diff-feed.ts`            | 486   | Deleted | —      | GC-45               | The turn diff of a checkpoint replaces the feed.                |
| `tools/file-diff-batch.ts`           | 374   | Deleted | —      | GC-45 (inferred)    | Nothing replaces it.                                            |
| `tools/file-diff-feed-merge.ts`      | 31    | Deleted | —      | GC-45 (inferred)    | Nothing replaces it.                                            |
| `tools/file-diff-git.ts`             | 336   | Deleted | —      | GC-45 (inferred)    | Nothing replaces it.                                            |

## Subagents

| File                 | Lines | Verdict | Target | Decision                   | Note                                                               |
| -------------------- | ----- | ------- | ------ | -------------------------- | ------------------------------------------------------------------ |
| `subagent-runner.ts` | 245   | Deleted | —      | TO-04, TO-A7, DL-05, AM-08 | `thread-start` replaces it. A child thread has no 10-minute limit. |

## The Tool gate and the MCP files

The MCP files that stay are in the `mcp` section of the base list.

| File                | Lines | Verdict | Target | Decision     | Note                                                                                          |
| ------------------- | ----- | ------- | ------ | ------------ | --------------------------------------------------------------------------------------------- |
| `tool-gate.ts`      | 107   | Deleted | —      | DL-04        | The engine gives an adapter the address and a current token of each MCP server.               |
| `tool-gate-http.ts` | 170   | Deleted | —      | DL-04, AM-01 | Nothing replaces the filter. `mcp` takes the two helpers that `mcp-server-verify.ts` imports. |

## The Context assembler and the scan of `.agents/`

| File                       | Lines | Verdict | Target | Decision     | Note                                                                                          |
| -------------------------- | ----- | ------- | ------ | ------------ | --------------------------------------------------------------------------------------------- |
| `context-assembler.ts`     | 399   | Deleted | —      | DL-08, WM-23 | Nothing replaces the scan. `runs` writes the Work context as the first message of the thread. |
| `context-fs.ts`            | 28    | Deleted | —      | DL-08        | Nothing replaces it.                                                                          |
| `authoring-tree.ts`        | 159   | Deleted | —      | DL-08        | Nothing replaces it. A Harness reads the committed files of a Project.                        |
| `subagent-file.ts`         | 111   | Deleted | —      | DL-08        | Nothing replaces it. The contribution kind `subagent` goes.                                   |
| `run-plan-skill-source.ts` | 61    | Deleted | —      | DL-08, DL-02 | Nothing replaces it.                                                                          |

## The Replay runner

| File                 | Lines | Verdict | Target | Decision     | Note                 |
| -------------------- | ----- | ------- | ------ | ------------ | -------------------- |
| `replay-harness.ts`  | 465   | Deleted | —      | DL-14        | Nothing replaces it. |
| `run-event-codec.ts` | 5     | Deleted | —      | DL-14, SS-58 | Nothing replaces it. |

## The engine tools that go

The three stack Tools stay. They are in the `stacks` section of the AFK list.

| File                           | Lines | Verdict | Target | Decision                | Note                                                                           |
| ------------------------------ | ----- | ------- | ------ | ----------------------- | ------------------------------------------------------------------------------ |
| `issue-search-tool.ts`         | 62    | Deleted | —      | TO-04, TO-A7            | Nothing replaces it. The agent uses a general tool.                            |
| `pull-request-tool.ts`         | 48    | Deleted | —      | TO-04, TO-A7            | Nothing replaces it. The agent uses a general tool.                            |
| `verify-publication-tool.ts`   | 76    | Deleted | —      | TO-04, TO-A7            | The check is a part of the `result` Tool.                                      |
| `worktree-setup-tool.ts`       | 35    | Deleted | —      | SP-07, GC-17, TO-21     | Nothing replaces it. The setup runs as the person. The `RunPromise` type goes. |
| `workflow-run-engine-tools.ts` | 184   | Deleted | —      | TO-04, TO-22 (inferred) | The Tool host of `cogwork-tools` replaces it.                                  |
