# Rework deletion list: the engine, vendors, the daemon and the rest, part 1

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## `github`

| File                                       | Lines | Verdict  | Target   | Decision                   | Note                                                                                                                                   |
| ------------------------------------------ | ----- | -------- | -------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `github/index.ts`                          | 11    | Deleted  | —        | DL-16                      | Each importer names the file that has the symbol.                                                                                      |
| `github/actions-job-log.ts`                | 53    | Kept     | `github` | CS-11                      | The excerpt of a failed job log.                                                                                                       |
| `github/adapter.ts`                        | 14    | Reworked | `github` | TO-02, TO-03 (inferred)    | Builds the read port only. No Workflow code of the engine writes to a tracker after the rework (TO-03): the agent uses a general tool. |
| `github/cli-credential.ts`                 | 217   | Kept     | `github` | GC-70                      | The third step of the credential lookup.                                                                                               |
| `github/client.ts`                         | 354   | Reworked | `github` | GC-70 (inferred)           | `GitHubRepoRef` names no Connection. Each call uses the credential of the machine.                                                     |
| `github/client-branches.ts`                | 20    | Kept     | `github` | CS-11                      | The branch calls.                                                                                                                      |
| `github/client-graphql.ts`                 | 319   | Kept     | `github` | CS-11                      | The GraphQL queries and decoders.                                                                                                      |
| `github/client-issues.ts`                  | 488   | Reworked | `github` | TO-02, TO-32 (inferred)    | `findIssueWithMarker`, `removeLabel`, `editComment` and `deleteComment` have no caller and go.                                         |
| `github/client-pull-closing-references.ts` | 126   | Kept     | `github` | CS-11                      | The closing references of a pull request.                                                                                              |
| `github/client-pulls.ts`                   | 463   | Reworked | `github` | TO-02 (inferred)           | `requestReview`, `createReview`, `listRequestedReviewers` and `getPullDiff` have no caller and go.                                     |
| `github/client-responses.ts`               | 303   | Kept     | `github` | CS-11                      | The response decoders.                                                                                                                 |
| `github/client-stacks.ts`                  | 77    | Kept     | `github` | CS-11                      | The stack calls.                                                                                                                       |
| `github/client-transport.ts`               | 514   | Reworked | `github` | GC-70                      | `credentialFor` reads the credential of the machine.                                                                                   |
| `github/feedback.ts`                       | 31    | Reworked | `github` | WM-38                      | Reads the agent mark in place of `hasCogworkMarker`.                                                                                   |
| `github/host.ts`                           | 483   | Reworked | `github` | TO-02, TO-32               | `issueActionsOf` and the write marker go. `issueReadsOf` stays.                                                                        |
| `github/markers.ts`                        | 41    | Reworked | `github` | WM-38, TO-32               | The agent mark is the one marker that stays. The write key marker goes.                                                                |
| `github/performance-issue-filer.ts`        | 341   | Kept     | `github` | DL-15                      | The GitHub side of the performance issue filer.                                                                                        |
| `github/provider.ts`                       | 503   | Reworked | `github` | TO-02, TO-32, GC-74, DL-07 | The action entries, the write marker and the review writes go. `resolvePullRequest` gives a list.                                      |
| `github/provider-slack-review-template.ts` | 139   | Deleted  | —        | DL-07, WM-08               | Nothing replaces it.                                                                                                                   |
| `github/provider-stacks.ts`                | 69    | Kept     | `github` | CS-11                      | The stack reads of the provider.                                                                                                       |
| `github/pull-request-behind-merged.ts`     | 94    | Kept     | `github` | CS-11                      | The condition "behind a merged pull request".                                                                                          |
| `github/pull-request-prose.ts`             | 223   | Kept     | `github` | CS-11                      | The Work context of a pull request.                                                                                                    |
| `github/pull-request-read-plan.ts`         | 90    | Kept     | `github` | CS-11                      | The reads that a poll uses again.                                                                                                      |
| `github/pull-request-trigger-source.ts`    | 514   | Kept     | `github` | CS-11                      | The pull request Trigger source.                                                                                                       |
| `github/source-control-target.ts`          | 66    | Reworked | `github` | GC-70 (inferred)           | The target of a Repository names no Connection.                                                                                        |

## `linear`

| File                             | Lines | Verdict  | Target   | Decision                | Note                                                                                                                                   |
| -------------------------------- | ----- | -------- | -------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `linear/index.ts`                | 6     | Deleted  | —        | DL-16                   | Each importer names the file that has the symbol.                                                                                      |
| `linear/account.ts`              | 38    | Kept     | `linear` | CS-11                   | The credential account of a Linear team.                                                                                               |
| `linear/adapter.ts`              | 31    | Reworked | `linear` | TO-02, TO-03 (inferred) | Builds the read port only. No Workflow code of the engine writes to a tracker after the rework (TO-03): the agent uses a general tool. |
| `linear/client.ts`               | 404   | Reworked | `linear` | TO-02, TO-03 (inferred) | The write calls and the marker lookups have no caller and go.                                                                          |
| `linear/client-credentials.ts`   | 118   | Kept     | `linear` | CS-11                   | The client-credentials token flow. `connections` reaches it through a port, because `connections` is below `linear` (CS-12).           |
| `linear/client-errors.ts`        | 125   | Reworked | `linear` | TO-02 (inferred)        | `classifyCreateFailure` and `markWriteMayHaveCommitted` go.                                                                            |
| `linear/client-issue-mapping.ts` | 167   | Reworked | `linear` | TO-02 (inferred)        | `toActionIssue` goes.                                                                                                                  |
| `linear/client-issue-reads.ts`   | 308   | Kept     | `linear` | CS-11                   | The issue reads.                                                                                                                       |
| `linear/client-queries.ts`       | 304   | Reworked | `linear` | TO-02 (inferred)        | The action issue queries go.                                                                                                           |
| `linear/client-schemas.ts`       | 184   | Reworked | `linear` | TO-02 (inferred)        | The action issue schemas go.                                                                                                           |
| `linear/client-transport.ts`     | 201   | Kept     | `linear` | CS-11                   | The transport and the credential check.                                                                                                |
| `linear/host.ts`                 | 427   | Reworked | `linear` | TO-02, TO-32, WM-38     | `issueActionsOf` and the write marker go. The reads use the agent mark.                                                                |
| `linear/labelled-reads.ts`       | 152   | Kept     | `linear` | CS-11                   | The labelled reads of the tracker Trigger source.                                                                                      |
| `linear/markers.ts`              | 19    | Reworked | `linear` | WM-38, TO-32            | The agent mark is the one marker that stays.                                                                                           |
| `linear/oauth.ts`                | 284   | Kept     | `linear` | CS-11                   | The OAuth token flow. `connections` reaches it through a port, because `connections` is below `linear` (CS-12).                        |

## `slack`

| File                    | Lines | Verdict  | Target  | Decision     | Note                                                                                |
| ----------------------- | ----- | -------- | ------- | ------------ | ----------------------------------------------------------------------------------- |
| `slack-client.ts`       | 516   | Reworked | `slack` | DL-07        | `findWrite` and the write key metadata go.                                          |
| `slack-source.ts`       | 484   | Reworked | `slack` | DL-07        | Stays with its three occurrences. The filter for a message that Cogwork wrote goes. |
| `slack-work-context.ts` | 101   | Kept     | `slack` | DL-07        | The Work context of a Slack thread.                                                 |
| `slack-write.ts`        | 454   | Deleted  | —       | DL-07, TO-02 | Nothing replaces it.                                                                |

## `granola`

| File                         | Lines | Verdict  | Target    | Decision                | Note                                                                     |
| ---------------------------- | ----- | -------- | --------- | ----------------------- | ------------------------------------------------------------------------ |
| `granola-http.ts`            | 101   | Kept     | `granola` | DL-15                   | The MCP reads on HTTP.                                                   |
| `granola-source.ts`          | 205   | Reworked | `granola` | DL-13 (inferred), DL-15 | The Trigger source stays. Its read of a `PlanRejected` Park record goes. |
| `granola-source-adapters.ts` | 439   | Kept     | `granola` | DL-15                   | The note reads of the Granola Trigger source.                            |

## `performance`

| File                               | Lines | Verdict | Target        | Decision | Note                        |
| ---------------------------------- | ----- | ------- | ------------- | -------- | --------------------------- |
| `performance-health-source.ts`     | 25    | Kept    | `performance` | DL-15    | The health source port.     |
| `performance-issue-filer.ts`       | 259   | Kept    | `performance` | DL-15    | The filer contract.         |
| `performance-metrics.ts`           | 165   | Kept    | `performance` | DL-15    | The process health metrics. |
| `performance-regression-sensor.ts` | 355   | Kept    | `performance` | DL-15    | The regression sensor.      |

## `daemon`

| File                      | Lines | Verdict  | Target   | Decision                                  | Note                                                                                                                 |
| ------------------------- | ----- | -------- | -------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `daemon.ts`               | 151   | Reworked | `daemon` | CM-04, PO-42, GC-31, TO-06                | The crash recovery of a Run, the grace window, the worktree maintenance and the plan refresh go from the heartbeats. |
| `daemon-engine.ts`        | 338   | Reworked | `daemon` | CS-12, DL-04, SS-58, TO-02                | The one composition root. The layers of each deleted system go. It wires the vendor adapters.                        |
| `daemon-handlers.ts`      | 184   | Reworked | `daemon` | SS-58, TO-06, TO-07, SET-23, WM-21, WM-46 | The handlers of each deleted RPC go: plan, activity, settings, publish, hand back.                                   |
| `daemon-watch.ts`         | 159   | Reworked | `daemon` | SS-58                                     | `watchActivity` goes. `watchEvents` stays.                                                                           |
| `commands.ts`             | 480   | Reworked | `daemon` | SET-23, DL-08, WM-46, PM-39               | The three setting commands and `handBack` go. The Workspace commands become Project commands.                        |
| `commands-connections.ts` | 342   | Reworked | `daemon` | PM-39, GC-70                              | The Connection commands stay. A Project selects no GitHub Connection.                                                |
| `read-model.ts`           | 116   | Reworked | `daemon` | PM-39, DL-11                              | Gives pictures of Projects. Ready-to-merge reads the stack record.                                                   |
| `event-publisher.ts`      | 212   | Reworked | `daemon` | PM-39, NW-21                              | Publishes Project pictures. The queue picture becomes the calculated Work item state.                                |
