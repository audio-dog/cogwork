# Work items that waited with no Run: method and limits

Part of [Work items that waited with no Run](./work-items-that-waited-with-no-run.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The data

| Source           | What it is                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| Control store    | A copy of `~/.cogwork/control.db`, taken 2026-12-14 22:25 UTC. `pragma integrity_check` gives `ok`. **[R]** |
| Telemetry store  | A copy of `~/.cogwork/telemetry.db`. It held spans from 19:14 to 22:13 UTC on 2026-12-14: 3 hours. **[R]**  |
| Desktop log      | `~/.cogwork/desktop/logs/main.log` and `main.old.log`: 2026-12-11 20:35 to 2026-12-14 22:13 UTC. **[R]**    |
| Provider records | `gh` reads of `audio-dog/cogwork` and of the Colony repository, 2026-12-14 about 22:50 UTC. **[R]**         |
| Engine source    | `main` at `c9f8a8973`. **[S]**                                                                              |

No script opened the live store. Each script opened the copy with `mode=ro`.

All times in this note are UTC. The maintainer works at UTC−7.

## What the Control store holds

- The store starts at 2026-11-04 17:06 and its last Run started at 2026-12-11 20:34. That is 37 days.
  **[R]**
- It has two Workspaces: Cogwork (GitHub issues) and Colony (Linear issues, team `REC`). Colony is a
  private repository, so this note gives its items by number only. **[R]**
- 803 Work items. 1,005 Runs: 847 `succeeded`, 92 `failed`, 46 `interrupted`, 11 `declined`,
  9 `exhausted`. **[R]**
- 1,280 Claims. Each Claim has a release. **[R]**
- 543 Parks. 97 hand backs: a person made 83 (55 with a note) and the engine made 14. **[R]**
- 1,634 Trigger admission rows: 1,623 processed and 11 pending. **[R]**
- Run events are kept only for the 339 Runs from 2026-12-03 21:27. The store pruned the events of the
  666 Runs before that. **[R]**

"The last 14 days" in this note is 2026-11-27 20:34 to 2026-12-11 20:34, the last 14 days in which the
store has Runs. The ticket's first numbers used 14 days back from 2026-12-08, so the counts differ by a
small number.

## How each number was made

1. **Parks.** Each Park got a cause from its `reason` JSON: the tag, and for `Exhausted` a pattern on
   the error text. A Park is "cleared" at the first hand back of the item after the Park, or at the
   first Claim of the same Operation after the Park. The wait is the time between the two. A hand back
   `by = cogwork` is the engine; all other values are a person.
2. **Stuck Parks.** A keyword rule gave each of the 49 summaries a first class. Then each summary was
   read, and 8 were moved by hand.
3. **Claims that no job held.** A release row has no time. The time of a release is between the Claim
   before it and the Claim after it in `sequence` order. A Claim counts as "held by no job" when the
   earliest possible release is more than 10 minutes after its Run ended.
4. **Late Runs.** Each admission row holds the time of its Trigger event (`event.atMillis`). For a
   failed check that is the time the check failed at the provider, and for a comment it is the time
   of the comment **[S]** (`pull-request-trigger-source.ts`). The wait is the time from the event to the
   first Claim of the same Workflow on the item. Time in which a Run of the item was in flight is
   taken out. Admissions on a parked item are left out.
5. **Runs that ended with work left.** For the 339 Runs with events, the `structured-output.complete`
   event gives the `stuck` flag and the summary, and the `workflow.action-plan` event gives the
   revision that started the Run. A pattern on the first 500 characters of the summary found the Runs
   that made no commit. Each of those summaries was then read.
6. **Live comparison.** The open pull requests and issues at the providers were read with `gh`, and
   each was compared with its rows in the copy of the store.

## Limits

- **The store does not record why an item waited.** The reason exists only in memory, in the scheduler
  queue **[S]** (`trigger-observation-verdict.ts`, `queueOf`). So the store can show that an item waited,
  but not the reason. This is a result, not only a limit.
- **The store does not record when the daemon ran.** A wait with no engine write can be a closed app or
  a poll that stopped. Only the desktop log tells them apart, and it holds 3 days.
- **A processed admission row does not say how it was processed.** A Run that acted and a decision of
  the engine set the same flag **[S]** (`trigger-observation-store.ts`).
- **The event time of a base conflict is not exact.** After a daemon restart, the engine dates a
  conflict from the last update of the pull request **[S]** (`conflictStartOf`). So the waits of the
  conflict Trigger are too long in some rows. The counts for failed checks and comments do not have
  this fault.
- **Provider history was not read for each item.** The live comparison covers the items that were
  open on 2026-12-14. The Linear record of each Colony issue was not read.
- **One machine, one person, 37 days.** The counts show which classes exist and their rough size. They
  are not rates for other machines.
