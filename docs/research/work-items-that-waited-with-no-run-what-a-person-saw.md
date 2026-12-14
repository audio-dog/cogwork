# Work items that waited with no Run: what a person saw

Part of [Work items that waited with no Run](./work-items-that-waited-with-no-run.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## What Cogwork can show

| Surface                   | What it shows                                                                                                     | Kept after the fact                 |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| The Board                 | Each Park, with the summary of its reason and its commands **[S]** (`workflow-attention.ts`)                      | Yes, in the Control store           |
| Park notice               | One comment on a parked issue, with the reason and the command **[S]** (`GLOSSARY-coordination.md`)               | Yes, at the provider                |
| The Feed and the item tab | "Queued · place N" and "Waiting · reason" for each item in the scheduler queue **[S]** (`feed.ts`, `item-tab.ts`) | No                                  |
| The Feed                  | Each Run with its status and summary                                                                              | Yes, until the store prunes the Run |
| Trigger source health     | For each source: `idle`, `observing` or `failed`, and one message **[S]** (`daemon.ts`)                           | No                                  |
| The telemetry store       | Spans and metrics. On 2026-12-14 it held 3 hours **[R]**                                                          | Hours                               |
| The desktop log           | Warnings of the engine. It held 3 days **[R]**                                                                    | Days, in a file                     |

## What the queue covers

The queue is the only surface for an item that waits with no Park. It is made in memory from the
verdict of each admission **[S]** (`trigger-observation-verdict.ts`, `queueOf`):

- A `Ready` verdict shows as "Queued".
- A `Waiting` verdict shows as "Waiting" with its reason: a Trigger filter that fails, for example a
  blocker that is open.
- A `Ready` verdict that the Run start refused shows as "Waiting" with the reason of the refusal: a
  Harness that is not ready, a Worktree setup that is not declared, or a branch that a different Run
  holds **[S]** (`workflow-run-attempts.ts`).
- A `Done` verdict does not show. A verdict is `Done` when the gate is `Claimed`, `Quiet`, `Parked` or
  `AwaitingRetry`, and when the Workflow processed the revision.
- An item that no source reported does not show, because it has no admission.

The reason of a wait is not written to the Control store. It is gone when the wait ends and when the
daemon stops. **[S]**

## Each class against the question "did a person see the reason?"

| Class                                                                       | A reason on a surface that lasts                        | Without a query of the Control store |
| --------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------ |
| W-01 to W-11: each class that has a Park                                    | Yes, the Park                                           | Yes                                  |
| W-03, W-04, W-11: a dependency install, a Harness stop, a readiness failure | Yes, but the raw error or a wrong reason, not the cause | Partly                               |
| W-12: a Claim that no job held                                              | No. The item looks like work in progress                | No                                   |
| W-13: a Run that started late                                               | No. The queue reason is in memory                       | Only while the wait lasted           |
| W-14: a Run that ended as `succeeded`, condition still true                 | No. The Feed shows a Run that succeeded                 | No                                   |
| W-15: a revision recorded as processed hides an event                       | No                                                      | No                                   |
| W-16: a gate that drops the item before observation                         | No. The item has no row                                 | No, and a query finds nothing also   |
| W-17: the daemon did not run                                                | No                                                      | No                                   |
| W-18: a Workflow that a person switched off or replaced                     | Only the Park of the old Workflow                       | Partly                               |
| W-19: a check inside the engine failed                                      | Only the desktop log                                    | No                                   |

## Three facts from the hand backs

- A person made 83 hand backs in 37 days, and wrote a note on 55. **[R]**
- For W-03 and W-04 the Park showed the error text, and the cause is in the note of the person:
  "regression from #1605", "The Claude spend limit stopped this Run". **[R]** The person found the
  cause outside Cogwork.
- The same note is on many hand backs: 5 at 00:24 on 2026-12-08, 4 at 20:19 and 4 at 23:05 on
  2026-12-07. **[R]** One cause parked many items, and the person handed each one back by hand.

## What a query was necessary for

Each fact below came from a query of the copy of the store or from the log. No surface of Cogwork
gives it:

- that five Claims had no job (W-12);
- how long an admission waited before its Run (W-13);
- that 18 of 41 Runs for a failed check made no commit (W-14);
- that two events on a pull request are still pending (W-15);
- that a pull request in conflict has no row (W-16), which a query of the store shows only as an
  absence;
- when the daemon ran (W-17);
- that the watcher of the pull request below fails on each pass (W-19).
