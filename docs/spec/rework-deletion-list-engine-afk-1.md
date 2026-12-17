# Rework deletion list: the engine, AFK modules, part 1

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## `triggers`

| File                                     | Lines | Verdict  | Target     | Decision                | Note                                                                                                                    |
| ---------------------------------------- | ----- | -------- | ---------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `trigger-source.ts`                      | 281   | Reworked | `triggers` | WM-08, DL-06            | `SweepCandidate` and the `sweep` call of the read port go. The Trigger source port and `startOver` stay.                |
| `provider-trigger-source.ts`             | 228   | Kept     | `triggers` | DL-01                   | The base of a provider Trigger source. It is not provider-runner code.                                                  |
| `provider-polling-stream.ts`             | 437   | Kept     | `triggers` | DL-01                   | The poll loop of a provider Trigger source.                                                                             |
| `tracker-trigger-source.ts`              | 459   | Reworked | `triggers` | WM-39                   | The origin read of the artifact store and the Cogwork cause go.                                                         |
| `tracker-trigger-source-poll-state.ts`   | 58    | Kept     | `triggers` | CS-11                   | The poll state of the tracker Trigger source.                                                                           |
| `clock-source.ts`                        | 423   | Reworked | `triggers` | WM-08                   | `schedule.sweep` and its read of idle items go. The schedule entries stay.                                              |
| `workflow-options.ts`                    | 60    | Kept     | `triggers` | WM-28 (inferred)        | The option readers of the Trigger catalog. Each Trigger source uses its types.                                          |
| `trigger-observation.ts`                 | 148   | Reworked | `triggers` | NW-21                   | `eligible`, `queue` and `recordRejection` go: `work-item-state` replaces them. The other calls stay.                    |
| `trigger-observation-admission.ts`       | 109   | Reworked | `triggers` | WM-39, PM-04, WM-01     | The lineage, the false `WorkspaceId` and the Operation of the queue entry go.                                           |
| `trigger-observation-admit.ts`           | 239   | Reworked | `triggers` | WM-39, WM-21, DL-13     | Reads the Workflow document, not a published copy. The `PlanRejected` Park record goes.                                 |
| `trigger-observation-assignees.ts`       | 166   | Kept     | `triggers` | NW-23                   | The Assignee allowlist is a Trigger filter.                                                                             |
| `trigger-observation-condition-state.ts` | 247   | Reworked | `triggers` | NW-21, WM-39            | The call of the Coordination gate and the lineage test go.                                                              |
| `trigger-observation-source-fibers.ts`   | 203   | Reworked | `triggers` | WM-08, NW-42 (inferred) | The read port has no sweep call. The end of a poll must make a Scheduler pass.                                          |
| `trigger-observation-store.ts`           | 321   | Reworked | `triggers` | WM-39                   | The lineage test goes. The admissions and the checkpoints stay.                                                         |
| `trigger-observation-subscriptions.ts`   | 150   | Reworked | `triggers` | WM-21, WM-01            | A subscription comes from the Workflow document. The Operation field goes.                                              |
| `trigger-observation-sweep.ts`           | 255   | Reworked | `triggers` | WM-08, NW-23            | The sweep reads go. The read port stays with `canPassAssigneeGate`, which the GitHub pull request Trigger source calls. |

## `work-item-state` (the files that it replaces)

The Coordination gate is in `coordination.ts`. The attention board and the park notice are in the last section.

| File                                 | Lines | Verdict | Target | Decision | Note                                                      |
| ------------------------------------ | ----- | ------- | ------ | -------- | --------------------------------------------------------- |
| `trigger-observation-verdict.ts`     | 63    | Deleted | —      | NW-21    | Replaced by `work-item-state`.                            |
| `trigger-observation-eligibility.ts` | 481   | Deleted | —      | NW-21    | Replaced by `work-item-state`. The refusals in memory go. |

## `coordination`

| File                                   | Lines | Verdict  | Target         | Decision                                 | Note                                                                                                |
| -------------------------------------- | ----- | -------- | -------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `coordination.ts`                      | 508   | Reworked | `coordination` | NW-21, WM-39, WM-41, WM-42, WM-46, CM-43 | Claims only. The gate, the lineage, the attempts, the retry delays, the parks and the handbacks go. |
| `coordination-control-store.ts`        | 432   | Reworked | `coordination` | WM-41, WM-46, WM-39                      | The SQL of attempts, handbacks, parks and lineage goes. The Claim events stay.                      |
| `coordination-control-store-claims.ts` | 92    | Reworked | `coordination` | WM-39, WM-01                             | A Claim row has no lineage and no Operation.                                                        |
| `coordination-control-store-rows.ts`   | 118   | Reworked | `coordination` | WM-41, WM-46                             | The stored forms of an attempt, a handback and a park go.                                           |
| `coordination-writes.ts`               | 58    | Reworked | `coordination` | WM-41, WM-46                             | The signal stays for `claim` and `release`. The other wrapped writes go.                            |
| `coordination-stacked-on.ts`           | 49    | Reworked | `stacks`       | DL-11, DL-13 (inferred)                  | The stacked-on record moves with the stack selection. The closed fact makes no Park record.         |
| `coordination-contract.ts`             | 67    | Reworked | `coordination` | NW-21, WM-41                             | A shared test. It gets a `-fixtures` name. Its checks of the gate and the attempts go.              |

## `scheduler`

| File           | Lines | Verdict  | Target      | Decision            | Note                                                                                 |
| -------------- | ----- | -------- | ----------- | ------------------- | ------------------------------------------------------------------------------------ |
| `scheduler.ts` | 503   | Reworked | `scheduler` | WM-50, NW-42, PO-42 | The limits stay. The end of a poll makes a pass. The grace window of the Drain goes. |

## `runs`

| File                                | Lines | Verdict  | Target | Decision                          | Note                                                                                                                  |
| ----------------------------------- | ----- | -------- | ------ | --------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `workflow-run.ts`                   | 464   | Reworked | `runs` | CM-04, WM-41, TO-02, WM-52, DL-04 | A Run continues in its thread and has four ends. The Action plan, the Run plan, the Tool gate and the touchpoints go. |
| `run-preparation.ts`                | 422   | Reworked | `runs` | CM-22, PM-15, GC-74, WM-52, AM-09 | The Session mint and the Run plan go. The temporary checkout becomes a Scratch folder. The Branch lease stays.        |
| `run-completion.ts`                 | 113   | Deleted  | —      | WM-41, WM-01, TO-02               | Replaced by `runs`. Each route of today goes: hand-off, fan-out, replan, exhausted, stuck.                            |
| `run-control.ts`                    | 103   | Reworked | `runs` | CM-15, PO-14 (inferred)           | The cancel of a Run stays. An interruption alone does not mean cancel.                                                |
| `workflow-run-cancel.ts`            | 45    | Reworked | `runs` | WM-41, DL-13                      | `cancelled` is an end of the Run. The `Cancelled` Park record goes.                                                   |
| `workflow-run-items-in-flight.ts`   | 16    | Kept     | `runs` | NW-24 (inferred)                  | The sweep of Claims reads it.                                                                                         |
| `crash-recovery.ts`                 | 100   | Reworked | `runs` | CM-04, PO-43, NW-24               | `recoverCrashedRuns` goes. The sweep of a Claim with no active Run stays.                                             |
| `workflow-run-admission.ts`         | 107   | Deleted  | —      | WM-01                             | Nothing replaces it. The Operation key, the hand-off and the fan-out go.                                              |
| `workflow-run-attempts.ts`          | 506   | Deleted  | —      | WM-41, WM-42, NW-21               | Replaced by `runs`. The continuation is the retry.                                                                    |
| `workflow-run-execution-context.ts` | 59    | Deleted  | —      | TO-02 (inferred)                  | It builds the context of the Action plan and of the engine tools. Nothing replaces it.                                |
| `workflow-run-pending-plan.ts`      | 201   | Deleted  | —      | TO-02 (inferred)                  | Nothing replaces it.                                                                                                  |
| `workflow-run-touchpoints.ts`       | 260   | Deleted  | —      | TO-06, TO-07, WM-46               | The plan approval, the answer choice and the hand back go. A request of the thread replaces them.                     |
| `operation-result.ts`               | 169   | Deleted  | —      | TO-50, TO-52                      | The `result` Tool replaces it.                                                                                        |
| `resume-policy.ts`                  | 55    | Deleted  | —      | DL-16, CM-22                      | Nothing replaces it. It has no production importer.                                                                   |
| `session-choice.ts`                 | 83    | Deleted  | —      | DL-16, CM-22                      | Nothing replaces it. It has no production importer.                                                                   |

## `workflows`

| File                            | Lines | Verdict  | Target      | Decision            | Note                                                                                                                                     |
| ------------------------------- | ----- | -------- | ----------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `workflow.ts`                   | 438   | Reworked | `workflows` | WM-05, WM-20, WM-21 | Stores one text document with its revision. The working copy, the publish step and the edits go.                                         |
| `workflow-catalog.ts`           | 56    | Reworked | `workflows` | TO-02, WM-23, WM-28 | Becomes the Trigger catalog. The action rows and the list of instruction packages go.                                                    |
| `issue-workflow-catalog.ts`     | 370   | Reworked | `workflows` | WM-08, WM-01, TO-02 | The coding pipeline becomes three documents: Triage, Implement, Follow-up. Granola to Issue stays. The two staleness sweep templates go. |
| `stacked-implement-template.ts` | 61    | Reworked | `workflows` | WM-08, SP-06        | Becomes a Workflow document. The Operation, the command rules and the Output action go.                                                  |
| `stacked-follow-up-template.ts` | 90    | Reworked | `workflows` | WM-08, SP-06        | Becomes a Workflow document. The Operation, the command rules and the Output action go.                                                  |
| `stacked-command-rules.ts`      | 66    | Deleted  | —           | SP-06, SP-A6        | Nothing replaces it. The rules of ADR 0045 stay as text in the templates.                                                                |

## `stacks`

| File                                  | Lines | Verdict  | Target   | Decision            | Note                                                                                                |
| ------------------------------------- | ----- | -------- | -------- | ------------------- | --------------------------------------------------------------------------------------------------- |
| `pull-request-publication.ts`         | 369   | Reworked | `stacks` | DL-12, DL-11, TO-32 | The publish procedure stays. It writes the new stack record. The origin with a write key goes.      |
| `pull-request-publication-failure.ts` | 64    | Kept     | `stacks` | TO-11 (inferred)    | The failed step of a publication, as data.                                                          |
| `pull-request-publication-stack.ts`   | 122   | Reworked | `stacks` | SP-19, DL-11, TO-32 | The checks on the connected account stay. `withWriteKey` goes.                                      |
| `publish-pull-request-tool.ts`        | 19    | Deleted  | —        | TO-21               | The description text moves to `cogwork-tools`. The publish procedure stays in `stacks`.             |
| `restack-pull-request-tool.ts`        | 176   | Reworked | `stacks` | TO-11, TO-21, GC-25 | `restack` stays and takes a Branch lease. The TanStack wrapper goes.                                |
| `stack-state-tool.ts`                 | 109   | Reworked | `stacks` | TO-11, TO-21, GC-74 | `read` stays and reads a list of pull requests. The TanStack wrapper goes.                          |
| `stack-selection.ts`                  | 129   | Kept     | `stacks` | TO-11 (inferred)    | The rule that selects the stack of a Work item.                                                     |
| `tracker-trigger-source-stack.ts`     | 50    | Kept     | `stacks` | CS-11               | The stack selection from the blockers of a Work item. The tracker Trigger source imports it also.   |
| `workflow-artifact-store.ts`          | 157   | Reworked | `stacks` | DL-11, WM-39, TO-02 | Becomes the store of the stack record, with its own table. The origin read and the lineage read go. |
| `worktree-push.ts`                    | 49    | Reworked | `stacks` | DL-12               | `pushBranchIfAhead` stays for `publish-pull-request`. It takes a Repository, not a Workspace.       |

## `start-over`

| File            | Lines | Verdict  | Target       | Decision     | Note                                                                                                             |
| --------------- | ----- | -------- | ------------ | ------------ | ---------------------------------------------------------------------------------------------------------------- |
| `start-over.ts` | 249   | Reworked | `start-over` | DL-06, GC-74 | A full reset of one Work item. It also deletes the threads of the Runs and the remote branch in each Repository. |
