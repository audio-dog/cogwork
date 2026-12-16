# Start over deletes what Cogwork knows about a Work item

Amended on 2026-12-16: Start over stays in the rework, as a full reset of one Work item. See [the amendment](#amendment-2026-12-16-start-over-stays-in-the-rework-as-a-full-reset).

Amended by ADR [0020](./0020-start-over-asks-each-holder-of-a-work-item-to-drop-it.md). Part of what Cogwork knows about an item is now in memory, so each module that holds it has a Start over operation, and Start over calls them.

ADR 0011 makes coordination records append-only: Hand Back adds a barrier, and the failures before it stay as evidence. That fits a person who judges old attempts stale. It does not fit a person who wants Cogwork to forget an item, for example after Runs started in the wrong order, or after a hand edit of the Control store left the item in a state no command reaches. **Start over** is that command, and it is the one exception to ADR 0011: for one tracker item it stops any active Run, then deletes the item's coordination records (admissions, source revisions, claims, attempts, parks, and handbacks), its Workflow action plans, its Run history, its worktree and local branch with any unpushed commits, the remote branch Cogwork pushed, the open pull request Cogwork opened, and Cogwork's park notices. It keeps the item's labels and Workflow output, so the item's Triggers admit it again on the next poll, as new work.

## Considered Options

- **A start-over barrier, like Hand Back.** Rejected by the maintainer: the item would look new to the engine but would keep its history, and the request is a clean start. Hand Back stays the barrier for "these attempts do not count".
- **Delete only the coordination records.** Rejected: a worktree, a branch, or an open pull request from the old Runs would then meet the new Run, which is the state that made the reset necessary.

## Consequences

- Start over applies only to tracker items (GitHub and Linear issues and pull requests). An engine-minted item (a Slack message, a Granola note) has no label to admit it again, so it would disappear until its source sends a new event.
- Before it deletes anything, the confirmation names the branch, the number of unpushed commits, the pull request, and the number of Runs.
- ADR 0011's rule stays for every other writer: only Start over deletes coordination records.

## Amendment (2026-12-16): Start over stays in the rework, as a full reset

Decided in [#1532](https://github.com/audio-dog/cogwork/issues/1532), with the maintainer (DL-06).

The rework removes most of what Start over deletes today. The Attempt record, the Action plan, the
park notice and the Run ledger go, and a Park is a calculated value (ADRs
[0056](../../../../docs/adr/0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md),
[0057](../../../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) and
[0065](../../../../docs/adr/0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md)).
The maintainer uses Start over during work on Cogwork, when a ticket gets into a bad state, so the
command stays. For one tracker item:

1. A preview names each thing that Start over removes. Nothing happens before the person confirms.
2. It stops each active Run of the Work item.
3. In each Repository, it closes the pull request of the branch of the Work item, and it deletes the
   local and the remote branch.
4. It removes the worktree folder.
5. It deletes the threads of those Runs, with their conversation and their checkpoints.
6. Each module that holds knowledge of the Work item drops it, as engine ADR 0020 says: the Claim,
   the Run records, the Trigger state, the stack record, and each dismissed Park.

After that, the Triggers of the item admit it again as new work.

- **Start over is the one command that deletes a branch.** A delete of a thread and the worktree
  cleanup delete none (ADR
  [0067](../../../../docs/adr/0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md)).
  The reason is the second rejected option above: a branch or an open pull request from the old
  Runs would meet the new Run.
- **A chat thread that points at the same worktree folder keeps its conversation.** The preview
  names it, and its next turn shows the setup card of ADR 0067.
- **A second Start over continues where the first one stopped,** when a step failed.
- **Where it is:** the page of the Work item, the CLI, and the `work-items` Tool for a thread in
  Full access outside plan mode.

Rejected by the maintainer: to keep the threads of the old Runs, to keep the branch and the pull
request, and to delete only the records.
