# Work items that waited with no Run: the classes that have no record

Part of [Work items that waited with no Run](./work-items-that-waited-with-no-run.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

No class below made a Park. For each one, the Control store has no row that tells a person to act, and
most have no row that gives the reason. These are the cases behind the question "why does this pull
request get no follow-up?".

## W-12: a Claim that no job held

- One incident. Five Runs ended as `interrupted` at 2026-12-08 00:18:21. Their five Claims were
  released between 19:35 and 19:42 on the same day. Each item was claimed for 19.3 hours or more with
  no Run. **[R]**
- Items: Colony issue REC-4516 and Colony pull requests 33416, 33424, 33426, 33473.
- 46 Runs ended as `interrupted` in 37 days. Only this incident left a Claim. **[R]**
- The ticket of the incident: the host killed the daemon after the drain marked the Runs and before
  the Claims were released ([#1668](https://github.com/audio-dog/cogwork/issues/1668)). The same class has four earlier tickets (#265, PR #584,
  #696, #950). **[D]**
- Who was able to correct it: then, only a person. Now the engine: commit `e8e73aa15` (2026-12-08)
  frees a Claim that no job holds on each maintenance heartbeat. **[S]** (`crash-recovery.ts`)
- What the person saw: a claimed item. A Claim looks the same as work in progress.

## W-13: a Run that started late

396 admissions of the four pull request Triggers have a Claim, were not parked, and have an event time
inside the store. **[R]**

| Wait from the event to the Claim                                   | Admissions | Median wait |
| ------------------------------------------------------------------ | ---------- | ----------- |
| Less than 5 minutes                                                | 202        | 51 s        |
| More than 5 minutes, and all 4 Run slots were in use               | 54         | 11 min      |
| More than 5 minutes, and the engine wrote nothing in that time     | 10         | 22 min      |
| More than 5 minutes, a slot was free, and the engine wrote records | 130        | 55 min      |

- The poll interval is 60 seconds **[S]** (`provider-trigger-source.ts`), and the first row agrees with
  it.
- The last row is one third of the admissions. 67 waited 5 to 60 minutes, 29 waited 1 to 6 hours, and
  34 waited more than 6 hours. 89 of the 130 are base conflicts, whose event time is not exact. 26 are
  failed checks, 11 are bot findings, and 4 are review comments. **[R]**
- For the failed-check Trigger alone: median 4 minutes, 75th percentile 28 minutes, 90th percentile
  58 minutes (83 admissions). **[R]**
- Known causes inside the last two rows: the rule that one Run at a time works on a stack **[S]**
  (`GLOSSARY-coordination.md`), which held Colony pull requests for 50 to 100 minutes on 2026-12-07 and
  2026-12-08 **[I]**; nights and weekends, when the app was closed **[I]**; and the cost of a poll. One
  poll read each Workspace in turn, and Colony took about 14 minutes, so Cogwork pull request 1561
  waited 28 minutes on 2026-12-05 ([#1585](https://github.com/audio-dog/cogwork/issues/1585)). **[D]**
- Cogwork pull request 1677 is in the last row: the check failed at 18:01, the Run started at 18:59,
  no Run was in flight, and the cause is not known. **[R]**
- **The store has no record of the reason for any of the 194 waits of more than 5 minutes.** While an
  item waits, the queue shows "Queued" or "Waiting" with a reason. That reason is in memory only.
  **[S]**
- Who was able to correct it: the engine. What the person saw: the reason, only while the wait lasted
  and only for the waits that the queue covers.

## W-14: a Run that ended as `succeeded` with the condition still true

The Run events of 2026-12-03 to 2026-12-11 hold 167 follow-up Runs that ended as `succeeded` with
`stuck: false`. **[R]**

| Trigger that started the Run | Runs | Made no commit |
| ---------------------------- | ---- | -------------- |
| A failed check               | 41   | 18             |
| A base conflict              | 45   | 4              |
| A comment or a bot finding   | 81   | 45             |

- **Failed check, 18 Runs with no commit.** 14 summaries name a cause outside the pull request: a test
  that fails on the base branch also, a flaky test, or a fault of the CI runner. 15 of the 18 name a
  person or ask for a re-run. Items: Colony pull requests 33415, 33416, 33417, 33419, 33420, 33426,
  33467, 33468, 33479, 33480, 33694, and Cogwork pull request 1677. **[R]**
- The same case has a ticket of 2026-11-19 ([#1037](https://github.com/audio-dog/cogwork/issues/1037)): "A 'checks failed' follow-up can end as
  a successful no-op while the check is still red." **[D]**
- After such a Run, the engine has the revision as processed, the gate is `Quiet`, and the check is
  still red. No Park exists. This is by design: "a repeated observation of a revision that a Workflow
  processed admits nothing for that Workflow" **[D]** (ADR 0034).
- In the same 9 days the same situation made a `Stuck` Park 2 times (Colony pull requests 33415 and
  33467). So the agent chose `stuck: true` in 2 of 16 cases. The record for the person depends on a
  choice of the agent. **[R]**
- **Base conflict, 4 Runs with no commit.** All on Colony pull request 33416 on 2026-12-08. GitHub
  marked the pull request as conflicting, and Git found no conflict. The engine started 13 more Runs
  on that pull request after the first. **[R]** The agent cannot clear this condition.
- **Comment or bot finding, 45 Runs with no commit.** Each comment is one revision, and each revision
  gets one Run **[S]** (`admitOccurrence`). Colony pull request 33642 got 5 Runs in 2 minutes, and each
  one answered "No-op". Colony pull request 33496 got 6 in 5 minutes. **[R]** These Runs are not a
  wait. They fill the Feed with Runs that did nothing, so a Run that left work is hard to see.
- Who was able to correct it: for an outside cause, only a person. What the person saw: a `succeeded`
  Run in the Feed and, for 8 of the 18 Runs, a comment on the pull request.

## W-15: a revision that the engine recorded as processed hides an event

- **The instance in the ticket** (the same check fails again on the same head) is corrected: commit
  `62cb5a624` (2026-12-08) puts the id of the job in the revision. **[S]** Two earlier instances have
  tickets: an issue that one poll missed ([#1033](https://github.com/audio-dog/cogwork/issues/1033), about 25 hours) and 86 admissions whose
  revision closed with no Run ([#1304](https://github.com/audio-dog/cogwork/issues/1304)). **[D]**
- **A live instance.** Three bot comments on Colony pull request 33694 have the same time,
  2026-12-11 20:32:37. One Run started for the comment that the engine observed last, and it ended as
  `succeeded`. The other two admission rows are still pending. **[R]** The observed revision is equal to
  the processed revision, so the gate is `Quiet` and the verdict of the two rows is `Done` **[S]**
  (`coordination.ts`, `trigger-observation-eligibility.ts`). The daemon ran for 5.5 hours on 2026-12-14
  and started nothing for them. **[R]**
- The one Run read all three comments in its Work Context, so no work was lost here. **[I]** But the
  store says that two events wait, and the queue does not show a `Done` verdict. **[S]**
- Who was able to correct it: the engine. What the person saw: nothing.

## W-16: a gate that drops the item before the engine observes it

- On 2026-12-14, Colony pull requests 33326 and 33327 were open, approved, and in conflict with their
  base. Their last updates were 2026-12-04 and 2026-12-03. The Colony follow-up Workflow is on and has
  the base-conflict Trigger. The store has no row of any kind for the two pull requests. **[R]**
- The pull request source asks the assignee gate first, and a "no" returns before any record **[S]**
  (`pull-request-trigger-source.ts`, `readPull`). The gate passes a pull request that links to no
  tracked issue only if the allowlist holds its author **[S]** (`trigger-observation-assignees.ts`). The
  Colony allowlist holds a Linear user id, and the Workspace tracks one Linear team. The two branches
  belong to a different team. **[R]** So the gate said "no". **[I]**
- The gate is silent by design: engine ADR 0008 says that it "never posts a note". Three tickets are
  failures on this path ([#988](https://github.com/audio-dog/cogwork/issues/988), [#1288](https://github.com/audio-dog/cogwork/issues/1288), [#1289](https://github.com/audio-dog/cogwork/issues/1289)). **[D]**
- Colony pull request 31839 was parked on 2026-12-07 and a person handed it back on 2026-12-09. It got
  no Run after that, and it was in conflict on 2026-12-14. It did get Runs on 2026-12-04 and
  2026-12-07, so the gate passed it then. The cause of the difference is not known.
- Who was able to correct it: only a person, with a change to the settings. What the person saw:
  nothing. The item is not on the Board, not in the queue, and not in the store.

## W-17: the daemon did not run

- The desktop log shows the engine closed at 2026-12-11 22:48 and started again at 2026-12-14 16:38:
  2.7 days. **[R]** The daemon is a child of the desktop app, so a closed app stops all Triggers.
- A review comment on Colony pull request 33635 at 2026-12-11 03:33 got its Run at 16:53, 13.3 hours
  later, when the app opened. **[R]**
- On 2026-12-14 the engine started 5 times and closed 3 times with code 134, after "Assertion failed:
  (errno == EINTR), function uv__io_poll". **[R]**
- Who was able to correct it: only a person. What the person saw: nothing after the fact. No record
  says "these items waited while the daemon did not run".

## W-18: a Workflow that a person switched off or replaced

- 4 of the 10 Workflows are off. 7 of the 11 pending admission rows belong to a Workflow that is off.
  **[R]**
- On 2026-12-09 a person handed back Colony pull requests 31831 and 31839 with the note "Colony moved
  from the stacked follow-up to the non-stacked follow-up". **[R]** The items of the old Workflow did
  not move to the new Workflow without that act.
- This is the maintainer's class "a change to one system that stopped admission in a different system".
- Who was able to correct it: only a person. What the person saw: a Park on the old Workflow, if the
  item had one.

## W-19: a check inside the engine that failed without a record

- The desktop log has 1,012 warnings in 3 days: "stacked-on pull request not checked", with the message
  "Missing key at merge_commit_sha". **[R]** The watcher of the pull request below did not decode the
  answer of GitHub, so it did not read the state of that pull request. **[I]**
- This is the maintainer's class "a defect in new engine code". The log is the only record.
- Who was able to correct it: only a person. What the person saw: nothing.
