# Work items that waited with no Run, and what a person saw

Date: 2026-12-14. Ticket:
[Research: Work items that waited with no Run, and what a person saw](https://github.com/audio-dog/cogwork/issues/1680).
It feeds
[Grill: no Work item waits without an owner and a reason](https://github.com/audio-dog/cogwork/issues/1681).

**Question.** In real Work items, how often and why did an item that matched its Trigger get no Run,
get a late Run, or still need work after its Run ended, and did Cogwork show a person the reason?

**Answer.**

- **How often.** The Control store of this machine holds 37 days. In that time the engine made 543
  Parks: 424 in one event of 26 minutes, and 119 others (80 in the last 14 days). A person handed an
  item back 83 times. For the cases with no Park: 194 of 396 pull request Trigger events waited more
  than 5 minutes for their Run, and 130 of those waited with a Run slot free. 18 of 41 Runs that a
  failed check started made no commit and ended as `succeeded`. Five Claims had no job for 19 hours.
  On 2026-12-14, two open pull requests in conflict with their base had no row in the store.
- **Why.** 19 classes, in the table below. 11 make a Park and 8 do not.
- **Did Cogwork show the reason.** For each class with a Park, yes. For each class with no Park, no.
  The Control store does not keep the reason of a wait: the reason is in memory while the item waits,
  and it is gone after that. For three classes the store has no row of any kind.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. All counts in the
table are **[R]**.

## The classes

"List" is the class of the maintainer's list in the ticket (C1 to C9, in
[the prior art index](./work-items-that-waited-with-no-run-prior-art.md)). "New" is a class that the
data added.

| ID   | Class                                                         | List   | Count in 37 days                      | Longest wait | Who was able to correct it | A person saw the reason  |
| ---- | ------------------------------------------------------------- | ------ | ------------------------------------- | ------------ | -------------------------- | ------------------------ |
| W-01 | A Workflow setting that no Run can satisfy                    | C2     | 424 Parks, 170 items, one event       | not cleared  | only a person              | yes, as 424 Parks        |
| W-02 | The sandbox stopped the gate or a write                       | C3     | 16 Parks, 11 items                    | 6.2 d        | only a person              | yes                      |
| W-03 | A dependency install failed in the setup sandbox              | C1, C2 | 16 Parks, 13 items                    | 111 min      | only a person              | the error, not the cause |
| W-04 | The Harness stopped                                           | C3     | 4 Parks, 4 items                      | 2.1 h        | only a person              | the error, not the cause |
| W-05 | A push failed (GitHub rate limit)                             | C3     | 4 Parks, 3 items                      | 28.5 h       | the engine, on a new event | yes                      |
| W-06 | A branch that a different worktree used                       | C5     | 10 Parks, 7 items                     | 46.2 h       | only a person              | yes                      |
| W-07 | A branch that diverged from its remote                        | C5     | 15 Parks, 15 items, one day           | 4.0 h        | only a person              | yes                      |
| W-08 | A Git operation in progress, or a second writer on the branch | C5     | 5 Parks, 4 items                      | 47.7 h       | only a person              | yes                      |
| W-09 | The base of a pull request changed                            | C6     | 8 Parks, 7 items                      | 2.0 h        | the engine, or a person    | yes                      |
| W-10 | The agent stopped and gave a reason (`stuck: true`)           | C4     | 27 Parks, 26 items                    | 6.2 d        | only a person              | yes                      |
| W-11 | A readiness failure, parked as `MissingOperation`             | C3     | 10 Parks, 10 items                    | 2.4 h        | only a person              | a wrong reason           |
| W-12 | A Claim that no job held                                      | C7     | 5 Claims, one incident                | 19.3 h       | the engine (now it does)   | no                       |
| W-13 | A Run that started late                                       | C9     | 194 of 396 events over 5 minutes      | days         | the engine                 | only while it waited     |
| W-14 | A Run that ended as `succeeded` with the condition still true | C4, C8 | 18 of 41 failed-check Runs, in 9 days | not ended    | only a person              | no                       |
| W-15 | A revision recorded as processed hides an event               | C8     | 1 corrected, 1 live (2 events)        | 3 d, open    | the engine                 | no                       |
| W-16 | A gate that drops the item before the engine observes it      | new    | 2 pull requests live, 1 more possible | 11 d, open   | only a person              | no, and no row           |
| W-17 | The daemon did not run                                        | new    | 2.7 days in the 3 days of the log     | 2.7 d        | only a person              | no, and no row           |
| W-18 | A Workflow that a person switched off or replaced             | C2     | 7 of 11 pending rows                  | open         | only a person              | partly                   |
| W-19 | A check inside the engine that failed without a record        | C1     | 1,012 warnings in 3 days              | open         | only a person              | no, only the log         |

## The parts

- [Method and limits](./work-items-that-waited-with-no-run-method.md)
- [The classes that have a Park](./work-items-that-waited-with-no-run-parks.md) (W-01 to W-11)
- [The classes that have no record](./work-items-that-waited-with-no-run-no-record.md) (W-12 to W-19)
- [What a person saw](./work-items-that-waited-with-no-run-what-a-person-saw.md)
- [The tickets](./work-items-that-waited-with-no-run-tickets.md): 123 cases from the issues and the
  pull requests, in 9 files
- [Prior art](./work-items-that-waited-with-no-run-prior-art.md), in 9 files

## Facts that apply to more than one class

1. **A Park is the only record that tells a person to act, and an agent decides if one exists.** For a
   failed check with a cause outside the pull request, the agent set `stuck: true` 2 times and
   `stuck: false` 14 times in 9 days. The first makes a Park. The second makes a Run that succeeded.
   **[R]**
2. **The reason of a wait is not stored.** The queue shows "Waiting" with a reason while the item
   waits **[S]**. No table holds it. So the question "why did this item get no Run yesterday?" has no
   answer in Cogwork. **[R]**
3. **Three classes have no row at all.** A gate that drops the item (W-16), a daemon that did not run
   (W-17), and a check that failed inside the engine (W-19). A query of the store finds nothing. **[R]**
4. **One cause parks many items, and a person hands back each one.** The pnpm faults parked 13 items,
   the Harness stop parked 4 in one minute, the branch divergence parked 15 in one day, and the
   Workflow setting parked 170. **[R]**
5. **A processed revision ends the work of the engine, not the condition.** ADR 0034 defines a
   processed revision by the end of a Run, not by the state at the provider **[D]**. W-14 and W-15 follow
   from that.
6. **Two instances are corrected in the code.** The engine now frees a Claim that no job holds
   (`e8e73aa15`), and a job that fails again after a re-run is a new revision (`62cb5a624`). **[S]** The
   classes W-12 and W-15 can still occur in a different form: W-15 has a live instance.
7. **Some Runs have no work.** 67 of 167 follow-up Runs that succeeded made no commit. Most of them
   came from one comment each, in groups of 4 to 6 Runs in 5 minutes on one pull request. **[R]** They
   are not a wait, but they fill the Feed.

## What the tickets add

A research agent read 148 issues and 17 pull request bodies. All of this section is **[D]**; the
detail is in [the tickets](./work-items-that-waited-with-no-run-tickets.md).

- **The classes come back after a fix.** A Claim that no job holds: 4 times before the fix that frees
  it on each heartbeat. A worktree that a Run left in a Git operation: 3 times. Scheduler slots or the
  daily budget used by work that cannot start: 5 times. The cost of a poll: with each new reader (ADR
  0046, "Seven tickets fixed one reader each"). pnpm in the sandbox: 5 times.
- **The long waits are the ones with no record.** The four waits of 15 hours or more in the tickets
  (#1668, #1177, #1033, #641) had no Park, and the item was in no list.
- **A person found the cause outside the UI.** Of 116 cases with a cause, the UI showed the real
  reason in 6, part of it in 35, and nothing in 54. Only a person was able to correct 71.
- **Three more classes.** Slots or budget used by work that cannot start (C13), a Park that stayed
  after its cause was gone or that had a wrong reason (C14), and a Run record or a UI state that was
  not true (C15). The 37 days of the store show C14 in W-11. They do not show C13 as a count, because
  the store does not record why a slot was in use.
- **An instruction is a probable source of W-14.** PR #1232 (2026-11-30) tells the follow-up agent, for
  a failure that occurs only in CI, to "push the merge of main, or speak and ask for a re-run". That
  is an inference of the research agent.
- **The surface for a wait came after the worst case.** The Queued and Waiting groups of the Feed were
  built after a wait of 21 hours (#1177). An item with a processed revision is in neither group.

## Not answered

- The cause of the wait of 58 minutes on Cogwork pull request 1677. The store has no reason, and the
  telemetry of that hour is gone.
- Why the assignee gate passed Colony pull request 31839 on 2026-12-07 and not after 2026-12-09.
- How many items waited because of W-16 and W-17 in the 37 days. Neither class leaves a row.
- The Linear record of each Colony issue was not read.
