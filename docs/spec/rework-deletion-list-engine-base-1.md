# Rework deletion list: the engine, base modules, part 1

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## `sqlite`

| File               | Lines | Verdict | Target   | Decision | Note                                                     |
| ------------------ | ----- | ------- | -------- | -------- | -------------------------------------------------------- |
| `sqlite-schema.ts` | 98    | Kept    | `sqlite` | SS-12    | The schema diff moves as it is. The three stores use it. |

## `control-store`

| File                      | Lines | Verdict  | Target          | Decision                                  | Note                                                                                                |
| ------------------------- | ----- | -------- | --------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `control-store-boot.ts`   | 470   | Reworked | `control-store` | SS-12, DF-05                              | The convergence loop moves to `sqlite`. The daemon lock, the backup and the boot stay.              |
| `control-store.ts`        | 491   | Reworked | `control-store` | SS-22, SS-A2, SET-23                      | The run-event retention and the three settings calls go. The store service and the write gate stay. |
| `control-store-rows.ts`   | 382   | Reworked | `control-store` | SET-23, DL-08                             | The rows of the three settings tables go. The Plugin install rows and the limit rows stay.          |
| `control-store-schema.ts` | 427   | Reworked | `control-store` | SS-58, TO-02, SET-23, WM-52, WM-46, PM-39 | 11 tables go, 6 change and 6 stay. See the table list below.                                        |

## `events`

| File                  | Lines | Verdict  | Target   | Decision     | Note                                                                                                            |
| --------------------- | ----- | -------- | -------- | ------------ | --------------------------------------------------------------------------------------------------------------- |
| `daemon-event-bus.ts` | 115   | Reworked | `events` | SS-54, SS-58 | The Run activity part goes: `activityOf`, `isRunActivity`, `runActivityStream`. The bus stays for other events. |

## `projects`

| File                     | Lines | Verdict  | Target     | Decision                   | Note                                                                                                   |
| ------------------------ | ----- | -------- | ---------- | -------------------------- | ------------------------------------------------------------------------------------------------------ |
| `registry.ts`            | 286   | Reworked | `projects` | PM-39, DL-08               | Becomes the Project registry. The scan of authoring trees goes.                                        |
| `registry-errors.ts`     | 24    | Reworked | `projects` | PM-39                      | The Workspace errors become Project errors.                                                            |
| `registry-loading.ts`    | 245   | Reworked | `projects` | PM-24, PM-03, DL-08        | Reads the Repositories from the disk. The one `owner/repository` and the local contributions go.       |
| `registry-lookup.ts`     | 18    | Reworked | `projects` | PM-39, PM-05               | Finds a Project. The lookup of the tracker binding changes.                                            |
| `registry-management.ts` | 50    | Reworked | `projects` | PM-05                      | The `register` that needs a tracker goes. The add of a folder replaces it.                             |
| `registry-rows.ts`       | 307   | Reworked | `projects` | PM-39, PM-24, GC-10, GC-32 | The rows of the Project table. `last_repository`, `worktree_root` and `worktree_reap_after_millis` go. |
| `registry-service.ts`    | 20    | Reworked | `projects` | PM-39                      | `WorkspaceRegistry` becomes the Project registry service.                                              |
| `projector.ts`           | 35    | Reworked | `projects` | PM-01, PM-39               | The registry state types use `ProjectId` and Repositories. 51 source files import them.                |

## `git`

| File                      | Lines | Verdict  | Target | Decision                   | Note                                                                                                                        |
| ------------------------- | ----- | -------- | ------ | -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `git.ts`                  | 155   | Reworked | `git`  | GC-60, CS-06, SP-06, GC-15 | The implementation moves in from `apps/cli`. `blockPush`, `allowPush`, `fastForward`, `rebase` and the operation record go. |
| `worktree.ts`             | 526   | Reworked | `git`  | GC-04, GC-15, GC-10, DL-12 | Makes and removes worktree folders for the chat and for a Run. The sync before a Run goes. The push part moves to `stacks`. |
| `worktree-diagnostics.ts` | 66    | Reworked | `git`  | GC-15                      | The divergence messages and the operation messages go. The two log calls stay.                                              |
| `worktree-error.ts`       | 15    | Reworked | `git`  | GC-15                      | The reasons `diverged` and `operation-in-progress` go.                                                                      |
| `worktree-fs.ts`          | 29    | Reworked | `git`  | CS-06, SP-07               | The implementation moves in from `apps/cli`. The setup runs with no sandbox.                                                |
| `worktree-item.ts`        | 47    | Kept     | `git`  | GC-04 (inferred)           | Start over uses it to remove a worktree folder and its local branch.                                                        |
| `worktree-link-key.ts`    | 32    | Kept     | `git`  | GC-14                      | Matches a pull request to a Work item by its branch name.                                                                   |
| `worktree-naming.ts`      | 39    | Reworked | `git`  | GC-14, GC-10               | The branch name stays. `worktreeRoot` goes: the folder is in the Data folder.                                               |
| `worktree-settings.ts`    | 21    | Reworked | `git`  | GC-10, GC-32, GC-17        | `root`, `reapAfterMillis` and `worktreeSetupDeclared` go. The remote, the base branch and the link paths stay.              |
| `worktree-maintenance.ts` | 105   | Deleted  | —      | GC-31, GC-32               | The cleanup rules replace it.                                                                                               |
| `branch-lease.ts`         | 73    | Reworked | `git`  | GC-24                      | The key becomes one Repository and one branch name.                                                                         |

## `connections`

| File                             | Lines | Verdict  | Target        | Decision         | Note                                                                                             |
| -------------------------------- | ----- | -------- | ------------- | ---------------- | ------------------------------------------------------------------------------------------------ |
| `connection.ts`                  | 463   | Kept     | `connections` | DL-09 (inferred) | The Connection records and their readiness.                                                      |
| `connection-verify.ts`           | 92    | Reworked | `connections` | CS-12            | The verifier becomes a port. The GitHub, Linear and Granola checks move to their vendor modules. |
| `credential-store.ts`            | 489   | Reworked | `connections` | DL-01, CS-06     | The provider API key calls go. The file store moves in from `apps/cli/src/credentials.ts`.       |
| `credential-store-file.ts`       | 37    | Reworked | `connections` | DL-01            | `providerKeys` goes from the file form.                                                          |
| `credential-store-resolution.ts` | 148   | Reworked | `connections` | DL-01            | `missingProviderKeyMessage` goes. The token resolution and the rotation stay.                    |
| `granola-login.ts`               | 25    | Kept     | `connections` | DL-15            | A sign-in port.                                                                                  |
| `slack-login.ts`                 | 23    | Kept     | `connections` | DL-07 (inferred) | A sign-in port. The Slack Trigger source needs it.                                               |
| `notion-login.ts`                | 28    | Kept     | `connections` | DL-15            | A sign-in port.                                                                                  |
| `magic-patterns-login.ts`        | 24    | Kept     | `connections` | DL-15            | A sign-in port.                                                                                  |

## `plugins`

| File                 | Lines | Verdict  | Target    | Decision     | Note                                                                                                |
| -------------------- | ----- | -------- | --------- | ------------ | --------------------------------------------------------------------------------------------------- |
| `plugin.ts`          | 479   | Reworked | `plugins` | AM-01, DL-09 | The load rule for `tools.read` goes. The catalog, the install, the MCP servers and the skills stay. |
| `plugin-manifest.ts` | 119   | Reworked | `plugins` | AM-01, DL-08 | The `tools` key of an MCP server file goes. The kinds `rules` and `subagent` go.                    |

## `mcp`

| File                            | Lines | Verdict  | Target | Decision                   | Note                                                                                                                                             |
| ------------------------------- | ----- | -------- | ------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mcp-skill.ts`                  | 95    | Reworked | `mcp`  | DL-04, CS-12               | Gives the address and a current token of each MCP server. The import of `linear/account` goes.                                                   |
| `mcp-server-verify.ts`          | 86    | Reworked | `mcp`  | AM-09, DL-04               | The check stays. It takes `vendorRequest` and `replyTexts` from `tool-gate-http.ts`, which goes.                                                 |
| `run-plan-mcp.ts`               | 119   | Reworked | `mcp`  | AM-09, WM-52, DL-04, DL-08 | The readiness of a Plugin MCP server stays. The switch, the Run plan member and the gated server go.                                             |
| `workflow-machine-readiness.ts` | 179   | Reworked | `mcp`  | AM-09, SET-23, GC-17       | The ready needs stay. The setup flag, the default Harness row and the contribution switch go.                                                    |
| `resource-references.ts`        | 86    | Kept     | `mcp`  | AM-09 (inferred)           | Finds Notion and Magic Patterns links in Work item text. No grill named the rule of ADR 0032; the Workflows spec (#1538) confirms that it stays. |

## `issue-tracker`

| File                      | Lines | Verdict  | Target          | Decision                       | Note                                                                                                                                                               |
| ------------------------- | ----- | -------- | --------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `issue-tracker.ts`        | 233   | Reworked | `issue-tracker` | TO-02, TO-03, WM-46 (inferred) | The read port stays. The action service and the park notice marker go. No engine code writes to a tracker after the rework (TO-03): the agent uses a general tool. |
| `issue-tracker-router.ts` | 42    | Reworked | `issue-tracker` | CS-12, TO-02 (inferred)        | `route` stays for the reads. The composition root builds the two vendor adapters.                                                                                  |

## `source-control`

| File                | Lines | Verdict  | Target           | Decision            | Note                                                                                                                               |
| ------------------- | ----- | -------- | ---------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `source-control.ts` | 255   | Reworked | `source-control` | GC-74, TO-02, DL-11 | `resolvePullRequest` gives a list. The review and comment writes of Output actions go. The artifact type becomes the stack record. |
| `ci.ts`             | 41    | Kept     | `source-control` | CS-11               | The state of a check run.                                                                                                          |

## `request-budget`

| File                | Lines | Verdict | Target           | Decision         | Note                                                     |
| ------------------- | ----- | ------- | ---------------- | ---------------- | -------------------------------------------------------- |
| `request-budget.ts` | 196   | Kept    | `request-budget` | GC-72 (inferred) | One budget for each credential, with the caller classes. |
