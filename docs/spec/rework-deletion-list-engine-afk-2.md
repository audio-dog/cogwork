# Rework deletion list: the engine, AFK modules, part 2

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## Output actions and the Action plan

These systems go and no module takes their job. The agent writes with Tools during the Run. `slack-write.ts` is in the `slack` section of the vendors list.

| File                                    | Lines | Verdict | Target | Decision         | Note                                                          |
| --------------------------------------- | ----- | ------- | ------ | ---------------- | ------------------------------------------------------------- |
| `workflow-action-entry.ts`              | 144   | Deleted | —      | TO-02            | Nothing replaces it.                                          |
| `workflow-action-plan.ts`               | 471   | Deleted | —      | TO-02            | Nothing replaces it.                                          |
| `workflow-action-plan-store.ts`         | 254   | Deleted | —      | TO-02 (inferred) | Nothing replaces it.                                          |
| `workflow-action-plan-written-items.ts` | 72    | Deleted | —      | TO-02            | Nothing replaces it.                                          |
| `workflow-action-registry.ts`           | 28    | Deleted | —      | TO-02            | Nothing replaces it.                                          |
| `workflow-actions-cogwork.ts`           | 149   | Deleted | —      | TO-02            | Nothing replaces it.                                          |
| `workflow-actions-issue.ts`             | 282   | Deleted | —      | TO-02            | Nothing replaces it.                                          |
| `workflow-actions-publication.ts`       | 89    | Deleted | —      | TO-02            | The check after the Run is a part of the `result` Tool.       |
| `workflow-actions-slack.ts`             | 134   | Deleted | —      | TO-02, DL-07     | Nothing replaces it.                                          |
| `workflow-actions-source-control.ts`    | 464   | Deleted | —      | TO-02            | Nothing replaces it. The two push functions stay in `stacks`. |

## The Run plan

| File                     | Lines | Verdict | Target | Decision            | Note                                                                                              |
| ------------------------ | ----- | ------- | ------ | ------------------- | ------------------------------------------------------------------------------------------------- |
| `run-plan.ts`            | 83    | Deleted | —      | WM-52, DL-08        | The stored Run plan goes. `runs` writes the Work context as the first message of the thread.      |
| `run-plan-resolution.ts` | 401   | Deleted | —      | WM-52, SP-06, GC-17 | Replaced by `runs`, which makes the Work context. The push rules and the setup readiness rule go. |
| `run-access.ts`          | 97    | Deleted | —      | SP-17               | Nothing replaces it.                                                                              |
| `workflow-run-access.ts` | 21    | Deleted | —      | SP-17               | Nothing replaces it.                                                                              |

## The Run ledger and the Run recorder

| File                          | Lines | Verdict | Target | Decision         | Note                                                                       |
| ----------------------------- | ----- | ------- | ------ | ---------------- | -------------------------------------------------------------------------- |
| `run-ledger.ts`               | 485   | Deleted | —      | SS-58, CM-20     | The Run record of `runs` and the session log of `thread-store` replace it. |
| `run-ledger-memory-events.ts` | 46    | Deleted | —      | SS-58 (inferred) | Nothing replaces it.                                                       |
| `run-recorder.ts`             | 142   | Deleted | —      | SS-58            | The session log of `thread-store` replaces it.                             |

## The attention board

| File                       | Lines | Verdict | Target | Decision     | Note                                                                           |
| -------------------------- | ----- | ------- | ------ | ------------ | ------------------------------------------------------------------------------ |
| `workflow-attention.ts`    | 300   | Deleted | —      | NW-21, NW-08 | Replaced by `work-item-state`. The "Needs you" tab reads the calculated state. |
| `workflow-notification.ts` | 124   | Deleted | —      | TO-02, TO-11 | The `tell-person` Tool replaces it.                                            |
| `park-notice.ts`           | 101   | Deleted | —      | WM-46, NW-08 | Nothing replaces it. Cogwork writes nothing on the tracker for a Park.         |
