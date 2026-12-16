# Rework deletion list: the engine, base modules, part 2

Part of [Rework deletion list](./rework-deletion-list.md). The verdicts and the decision IDs are explained there.

## The Control store tables

The tables of `control-store-schema.ts`: 23 tables.

| Table                              | Verdict  | Decision                   | Note                                                                                               |
| ---------------------------------- | -------- | -------------------------- | -------------------------------------------------------------------------------------------------- |
| `daemon_limits`                    | Kept     | WM-50, PM-34               | `per_workspace_concurrency` is the limit of a Project.                                             |
| `connections`                      | Kept     | DL-09 (inferred)           |                                                                                                    |
| `contribution_settings`            | Deleted  | SET-23, DL-08              | Nothing replaces the switch.                                                                       |
| `harness_settings`                 | Deleted  | SET-23                     | The Settings files replace it.                                                                     |
| `operation_settings`               | Deleted  | SET-23                     | The Settings files replace it.                                                                     |
| `plugin_installs`                  | Kept     | DL-09 (inferred)           |                                                                                                    |
| `coordination_items`               | Kept     | CM-43 (inferred)           | The parent row of each Claim event.                                                                |
| `coordination_source_revisions`    | Kept     | NW-21, NW-31               | The processed revision only stops a second Run on the same input.                                  |
| `trigger_admissions`               | Reworked | WM-39, WM-01               | The payload has no lineage and no Operation.                                                       |
| `trigger_subscription_checkpoints` | Kept     | CS-11                      |                                                                                                    |
| `coordination_claim_events`        | Reworked | WM-39, WM-01, CM-43        | The lineage columns and the `operation` column go. A Claim names its holder as data.               |
| `coordination_stacked_on`          | Reworked | DL-11, DL-13 (inferred)    | Moves to `stacks`. `closed_at_millis` does not make a Park record.                                 |
| `workflows`                        | Reworked | WM-21, WM-05               | One document with its revision. `working_copy` and `published_copy` go.                            |
| `workflow_action_plans`            | Deleted  | TO-02                      | Nothing replaces it.                                                                               |
| `workflow_action_artifacts`        | Deleted  | TO-02, DL-11               | The new stack record table of `stacks` holds the publication records.                              |
| `coordination_attempts`            | Deleted  | WM-41, WM-42               | The continuation is the retry.                                                                     |
| `coordination_handbacks`           | Deleted  | WM-46                      | Nothing replaces it.                                                                               |
| `coordination_parks`               | Deleted  | WM-46, DL-13               | A Park is a calculated value. The Run record stores a dismiss.                                     |
| `runs`                             | Reworked | CM-14, WM-52, PM-01        | Only AFK facts stay. The token, Session, Harness, Operation and event columns go.                  |
| `run_plans`                        | Deleted  | WM-52                      | Nothing replaces it.                                                                               |
| `sessions`                         | Deleted  | SS-58                      | The Session record of the Thread store replaces it.                                                |
| `run_events`                       | Deleted  | SS-58                      | The session log of the Thread store replaces it.                                                   |
| `workspaces`                       | Reworked | PM-39, PM-24, GC-10, GC-32 | Becomes the Project table. `last_repository`, `worktree_root` and `worktree_reap_after_millis` go. |
