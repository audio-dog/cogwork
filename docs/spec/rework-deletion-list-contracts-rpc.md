# Rework deletion list: the RPC contract

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## The 56 RPCs of `packages/contracts/src/rpc.ts`

The group is `Q` for `DaemonQueries` (24) and `C` for `DaemonCommands` (32).

| RPC                           | Group | Verdict  | Decision                 | Note                                                                                        |
| ----------------------------- | ----- | -------- | ------------------------ | ------------------------------------------------------------------------------------------- |
| `GetStatus`                   | Q     | Reworked | PM-39, DL-08             | The status lists Projects. `contributions` goes.                                            |
| `GetMetrics`                  | Q     | Kept     | DL-15 (inferred)         | The text of the live daemon metrics.                                                        |
| `GetControlStore`             | Q     | Reworked | SET-23                   | The picture loses the Harness, Operation and contribution settings.                         |
| `GetPlugins`                  | Q     | Reworked | AM-01, DL-09             | The tool lists go from the overview.                                                        |
| `GetConnections`              | Q     | Kept     | CS-05 (inferred)         | No decision changes it.                                                                     |
| `GetHarnessCatalogs`          | Q     | Reworked | DL-03                    | `policyProfiles` goes.                                                                      |
| `GetHarnessReadiness`         | Q     | Reworked | SET-23, HA-13            | The enablement comes from a setting. The state is the state of each Harness account.        |
| `GetGitHubPriorityFields`     | Q     | Reworked | PM-39, GC-70             | The payload names a Project. The Connection binding changes.                                |
| `GetIssueTrackerPeople`       | Q     | Reworked | PM-39                    | The payload names a Project. The assignee allowlist stays (NW-23).                          |
| `GetLinearTeams`              | Q     | Reworked | PM-39                    | The payload names a Project.                                                                |
| `ListRuns`                    | Q     | Reworked | WM-52, SS-58             | `RunSummary` loses `eventCount` and `eventsPrunedAtMillis`. The Run record gets new fields. |
| `GetRunEvents`                | Q     | Deleted  | SS-58                    | A read call of the thread replaces it (SS-51).                                              |
| `ResolveWatchTarget`          | Q     | Reworked | SS-51 (inferred)         | Only the CLI `watch` uses it. It must give the thread of the Run.                           |
| `WatchActivity`               | Q     | Deleted  | SS-58                    | A reader of the thread reads by its own cursor (SS-54).                                     |
| `WatchEvents`                 | Q     | Reworked | SS-54, SS-58             | The event `RunActivity` goes. The other events stay.                                        |
| `ListWorkflows`               | Q     | Reworked | WM-21                    | A record holds one Workflow document.                                                       |
| `ListWorkflowNotifications`   | Q     | Deleted  | TO-02                    | The `tell-person` Tool replaces the notification (TO-11).                                   |
| `ListWorkflowAttention`       | Q     | Deleted  | NW-21, WM-46             | The state of a Work item is a calculated value. "Needs you" is new (NW-08).                 |
| `GetWorkflow`                 | Q     | Reworked | WM-21                    | The record has no working copy and no published copy.                                       |
| `ValidateWorkflow`            | Q     | Reworked | WM-22, WM-20             | It validates the Markdown document. A Diagnostic has two classes.                           |
| `GetWorkflowCatalog`          | Q     | Reworked | WM-28, TO-02             | It becomes the Trigger catalog. The action entries go.                                      |
| `GetWorkflowTemplates`        | Q     | Reworked | WM-08                    | Six templates in the new document form.                                                     |
| `ListWorkflowOptions`         | Q     | Reworked | PM-39                    | The payload `workspaces` names Projects.                                                    |
| `PreviewStartOver`            | Q     | Reworked | DL-06                    | The preview covers each Repository and the threads of the Runs.                             |
| `CancelRun`                   | C     | Kept     | WM-41 (inferred)         | Cancelled is one of the four ends of a Run. The error names a `RunStatus`.                  |
| `ApproveWorkflowPlan`         | C     | Deleted  | TO-06, TO-07             | The Action plan goes (TO-02).                                                               |
| `RejectWorkflowPlan`          | C     | Deleted  | TO-06, TO-07             | The Action plan goes (TO-02).                                                               |
| `ChooseWorkflowAnswer`        | C     | Deleted  | TO-06, TO-07             | The Question of a Workflow goes (WM-01).                                                    |
| `DismissWorkflowNotification` | C     | Deleted  | TO-02 (inferred)         | It goes with `ListWorkflowNotifications`.                                                   |
| `HandBack`                    | C     | Deleted  | WM-46 (inferred)         | The Handback record goes.                                                                   |
| `StartOver`                   | C     | Reworked | DL-06                    | A full reset of one Work item. The refusal reasons can change.                              |
| `SetScheduling`               | C     | Kept     | WM-50                    | The scheduler stays in the engine.                                                          |
| `ReportProcessHealth`         | C     | Kept     | DL-15 (inferred)         | The desktop app sends its health samples.                                                   |
| `CheckHarnesses`              | C     | Reworked | HA-13                    | Checks each Harness account on request.                                                     |
| `SetDaemonLimit`              | C     | Kept     | WM-50                    | Ticket #1538 decides which daemon limits stay.                                              |
| `SetContributionSetting`      | C     | Deleted  | DL-08, SET-23            | The switch for each contribution goes.                                                      |
| `SetHarnessEnabled`           | C     | Deleted  | SET-23 (inferred)        | The Control store holds no setting.                                                         |
| `SetOperationSetting`         | C     | Deleted  | SET-23 (inferred), WM-28 | The default Harness, model and model options of a Run become settings.                      |
| `RegisterWorkspace`           | C     | Reworked | PM-39, PM-05             | The add of a folder makes a Project. No tracker is necessary.                               |
| `UpdateWorkspace`             | C     | Reworked | PM-39                    | It changes the Project record.                                                              |
| `InstallPlugin`               | C     | Kept     | DL-09                    |                                                                                             |
| `UninstallPlugin`             | C     | Kept     | DL-09                    |                                                                                             |
| `EstablishConnection`         | C     | Kept     | CS-05 (inferred)         | The result field `danglingWorkspaces` names Projects (PM-01).                               |
| `LoginGranola`                | C     | Kept     | DL-15                    |                                                                                             |
| `LoginSlack`                  | C     | Kept     | DL-07                    | The Slack Trigger source stays.                                                             |
| `LoginNotion`                 | C     | Kept     | DL-15                    |                                                                                             |
| `LoginMagicPatterns`          | C     | Kept     | DL-15                    |                                                                                             |
| `ReconnectConnection`         | C     | Kept     | CS-05 (inferred)         | See `EstablishConnection`.                                                                  |
| `RemoveConnection`            | C     | Kept     | CS-05 (inferred)         | See `EstablishConnection`.                                                                  |
| `DeregisterWorkspace`         | C     | Reworked | PM-39                    | It removes a Project.                                                                       |
| `RebindWorkspace`             | C     | Reworked | PM-39                    | It changes the Project folder.                                                              |
| `CreateWorkflow`              | C     | Reworked | WM-20, WM-21             | The payload is the whole document.                                                          |
| `EditWorkflow`                | C     | Deleted  | WM-21                    | A save sends the whole document with its revision.                                          |
| `PublishWorkflow`             | C     | Deleted  | WM-21                    | No publish step.                                                                            |
| `SwitchWorkflow`              | C     | Reworked | WM-21                    | The refusal `no-published-revision` goes.                                                   |
| `DeleteWorkflow`              | C     | Kept     | WM-21 (inferred)         | Cogwork keeps each revision that a Run used.                                                |

## Other exports of `rpc.ts`

| Export                                          | Verdict  | Decision                | Note                                                           |
| ----------------------------------------------- | -------- | ----------------------- | -------------------------------------------------------------- |
| `StartOverRefused`, `StartOverPreview`          | Reworked | DL-06                   | The preview adds the Repositories and the threads.             |
| `CancelRunError`                                | Kept     | WM-41 (inferred)        | Its field `status` follows `RunStatus`.                        |
| `WorkItemNotFound`                              | Deleted  | PM-01 (inferred), CS-24 | No file imports it. It names a `WorkspaceId`.                  |
| `DaemonQueries`, `DaemonCommands`, `DaemonRpcs` | Reworked | SS-57                   | The groups stay. The transport is NDJSON on the daemon socket. |

## RPCs that the decisions add

| RPC                                                     | Decision     |
| ------------------------------------------------------- | ------------ |
| Three calls that read a thread                          | SS-51, CS-05 |
| A save of the whole Workflow document with its revision | WM-21        |
| "Run now" as a command                                  | WM-35        |
