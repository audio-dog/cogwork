# Work items that waited with no Run: the tickets

Part of [Work items that waited with no Run](./work-items-that-waited-with-no-run.md).

A research agent read the issues and the pull requests of `audio-dog/cogwork` on 2026-12-14, with `main` at `c9f8a8973`. It read only. It did not query the Control store. The classes C1 to C12 are in the [prior art index](./work-items-that-waited-with-no-run-prior-art.md). The tickets added three classes, C13 to C15, which the next section defines.

## The parts

- [Cases 1 of 5](./work-items-that-waited-with-no-run-tickets-cases-1.md): #81 to #749
- [Cases 2 of 5](./work-items-that-waited-with-no-run-tickets-cases-2.md): #818 to #1018
- [Cases 3 of 5](./work-items-that-waited-with-no-run-tickets-cases-3.md): #1030 to #1476
- [Cases 4 of 5](./work-items-that-waited-with-no-run-tickets-cases-4.md): #1517 to PR #876
- [Cases 5 of 5](./work-items-that-waited-with-no-run-tickets-cases-5.md): PR #997 to PR #1686
- [Patterns 1 of 2](./work-items-that-waited-with-no-run-tickets-patterns-1.md): what a person saw, which fixes added a reason, which classes came back
- [Patterns 2 of 2](./work-items-that-waited-with-no-run-tickets-patterns-2.md): changes across systems, Runs that ended with work left, waits, decisions on record
- [Quotes and what was not found](./work-items-that-waited-with-no-run-tickets-quotes.md)

## The classes and the fields

The classes C1 to C9 are from the task. The research agent added four classes, because some cases fit
none of the nine. The numbers C11 and C12 belong to two classes of the data, so they are not in this
list:

- **C10**: an observation read that missed or dropped the item with no record (a page limit, a failed lookup read as "no", a decode fault, a false blocker, an ownership scope).
- **C13**: scheduler slots or the daily budget used by work that cannot start.
- **C14**: a Park that stayed after its cause was gone, that did not clear on a new event, or that had a wrong reason.
- **C15**: a Run record or the UI showed a state that was not true (`running` with no work, `succeeded` after a restart, `interrupted` while active).
- **V** is not a cause. It marks a ticket that only adds a reason or a surface to the UI.

"(also Cx)" gives a second class that also applies. In the column "Fix", a number is a pull request unless the text says a different thing. When I was not sure of a class, the row says so. Times are as the issue gives them (local time of the maintainer, UTC-7 or UTC-8, unless the row says UTC). In the column "Seen in the UI", `no` means that the issue shows that a person found the cause in the Control store, the telemetry store, a log, or the provider, or that the issue says that nothing showed. `partly` means that the UI showed a park, a label or a failure, but not the real cause.

## Count by class

The count uses the first class of each row. The last column lists the rows that name the class as a second class.

| Class | Meaning                                                                                               | Count of rows | Issues and pull requests                                                                                                                     | Also named as a second class in         |
| ----- | ----------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| C1    | A defect in new engine code                                                                           | 6             | #81, #395, #724, #845, #944, #987                                                                                                            | #394, #695, PR #376                     |
| C2    | A change to one system that stopped admission in a different system                                   | 8             | #723, #733, #981, #985, #1015, #1539, PR #1627, PR #1653                                                                                     | none                                    |
| C3    | A Park or a stop for an environment fault: the sandbox, a dependency install, a Harness stop          | 22            | #359, #390, #396, #518, #613, #892, #935, #940, #967, #970, #972, #982, #1018, #1031, #1216, #1301, #1307, #1517, #1571, #1573, #1574, #1651 | #1030, #1037, #1572, PR #1627, PR #1653 |
| C4    | An agent that reported an unmet precondition, or asked a person to act, and did no more               | 10            | #82, #960, #974, #1037, #1572, #1680, PR #720, PR #876, PR #1208, PR #1232                                                                   | #1517, #1651                            |
| C5    | A branch that a different worktree used, or a worktree that diverged or was left in a git operation   | 12            | #276, #277, #434, #695, #704, #705, #707, #1013, #1014, #1622, #1633, PR #1686                                                               | #696, #981, #1042                       |
| C6    | A pull request whose base changed                                                                     | 4             | #1030, #1463, #1588, #1671                                                                                                                   | #1217, #1222, PR #1686                  |
| C7    | A Claim that no job held                                                                              | 9             | #265, #394, #696, #1668, #1675, #1678, #1683, #1685, PR #584                                                                                 | none                                    |
| C8    | A Trigger revision recorded as processed while the condition stayed true                              | 4             | #1033, #1304, #1557, #1680                                                                                                                   | #846, #1037, #1387, #1539, PR #1686     |
| C9    | A poll that was slow or stopped                                                                       | 15            | #245, #749, #986, #989, #1219, #1220, #1262, #1387, #1392, #1394, #1585, #1609, #1612, #1646, #1680                                          | #723                                    |
| C10   | New: an observation read that missed or dropped the item with no record                               | 8             | #331, #417, #641, #735, #988, #1288, #1289, PR #997                                                                                          | #986, #1033, #1220                      |
| C13   | New: scheduler slots or the daily budget used by work that cannot start                               | 5             | #950, #990, #1177, #1207, PR #376                                                                                                            | #1539                                   |
| C14   | New: a Park that stayed after its cause was gone, did not clear on a new event, or had a wrong reason | 10            | #476, #556, #846, #857, #1017, #1217, #1222, #1408, #1476, #1648                                                                             | #82, #892, #935, #990, #1015            |
| C15   | New: a Run record or the UI showed a state that was not true                                          | 3             | #962, #1042, #1203                                                                                                                           | #395, #950, #1651                       |
| V     | Not a cause: a ticket that only adds a reason or a surface to the UI                                  | 7             | #818, #1186, #1188, #1190, #1191, #1393, #1602                                                                                               | none                                    |
| Total |                                                                                                       | 123           |                                                                                                                                              |                                         |

Of the 116 rows that have a cause class, the column "Who was able to correct it" starts with "only a person" in 71 rows. The column "Seen in the UI" starts with `no` in 54 rows, with `partly` in 35 rows, with `yes` in 6 rows, and it is `not stated` in 16 rows. The other 5 rows refer to a different row, or describe only the state after the fix.

## Method

I ran these commands. Each one only reads.

1. `gh label list --repo audio-dog/cogwork --limit 200`. Result: 23 labels. No label has the name `retro`. The retro issues have the label `origin:selfperf` and a title that starts with "Retro from".
2. `gh issue list --repo audio-dog/cogwork --state all --limit 3000 --json number,title,state,labels,createdAt,closedAt`. Result: 875 issues, opened from 2026-08-13 to 2026-12-10. I read each title.
3. `gh pr list --repo audio-dog/cogwork --state all --limit 3000 --json number,title,state,mergedAt,createdAt,closedAt`. Result: 845 pull requests. I filtered the titles with this pattern (case not important): `^fix|^revert|claim|park|stuck|poll|worktree|admission|revision|trigger|waiting|scheduler|follow-up|orphan|lease|drain|recover|exhaust|hand.?back|attention|feed|budget|stall`. Result: 193 titles, and I read each of them.
4. `gh issue list --repo audio-dog/cogwork --state all --limit 300 --search "<words>" --json number,title,state,createdAt,closedAt`, one time for each of these 39 word sets: `no Run`, `not start`, `never started`, `no follow-up`, `stuck`, `Park`, `parked`, `Claim`, `orphan`, `stale`, `admission`, `Quiet`, `revision`, `processed`, `poll`, `worktree`, `diverged`, `base changed`, `retarget`, `Exhausted`, `WorktreeBlocked`, `pnpm store`, `sandbox`, `did not publish`, `silent`, `why`, `retro`, `waited`, `never runs`, `stays running`, `lease`, `heartbeat`, `rate limit`, `daily budget`, `hand back`, `WriteFailed`, `Cancelled`, `interrupted`, `crashed`. The search is not exact: `no Run`, `not start` and `Claim` each gave the limit of 300 results, and `retarget` gave 0. Thus the title scan of step 2 was the primary filter, and I used the searches to find issues that the scan missed.
5. The same command with an exact phrase in quotation marks for `retarget`, `HopCap`, `DraftOutcomeUnknown`, `NoWorkspaceRecognized`, `base changed`, `orphan lease`, `stale lease`.
6. `gh issue view <n> --repo audio-dog/cogwork --json number,title,state,labels,createdAt,closedAt,body,comments,author,url,closedByPullRequestsReferences` for 155 issues. I read 148 of them. I read the body of each one (the first 3,200 characters when it was longer). I read all comments of #978, #818, #889, #962, #1572, #1668, #1678, #1680, #1681 and #1517, and the triage comment of #990. For the other issues I read the first 350 to 500 characters of each comment.
7. `gh pr view <n> --repo audio-dog/cogwork --json number,title,state,createdAt,mergedAt,closedAt,body,url,closingIssuesReferences` for 40 pull requests. I read the body of 17 of them (the first 2,600 characters, and all of #1669 and #1318).
8. `gh api repos/audio-dog/cogwork/issues/<n>` (the field `state_reason`) for 20 issues that closed with no linked pull request, and `gh api repos/audio-dog/cogwork/issues/<n>/timeline` for 10 issues, to find the pull requests that refer to them.
9. `rg -l -i "Park|Claim|admission|Quiet" docs/adr` (29 files of 70), and `ls packages/engine/docs/adr`. I read ADR 0034, ADR 0036, ADR 0043 with its amendment of 2026-12-05, and the Context of ADR 0046, ADR 0053 and ADR 0055. I read the first paragraph of ADR 0003, 0007, 0033, 0035, and of engine ADR 0002 (diverged worktree), 0008, 0011, 0013, 0016, 0020 and 0021. I read the lines of ADR 0044 and ADR 0045 that have "park" or "lease".
10. `rg` in the source for three facts: the checks revision (`packages/engine/src/github/pull-request-trigger-source.ts:231`), the `Quiet` gate (`packages/engine/src/coordination.ts:167`), and the park reasons (`packages/contracts/src/coordination.ts:195-219`).

Limits of the method:

- The account `taylorfsteele` opened each issue that I read. Cogwork posts with that account also. 31 of the 155 issue bodies that I fetched start with "This was generated by AI during triage", and many triage comments have the same mark. Thus "the maintainer wrote it" is sure only for text that has no such mark and that a person clearly typed.
- Many incident items are in the `colony` Workspace (Linear keys `REC-`, `GRO-`, `PROD-`, and pull requests of `colonylabs/colony`). I read only what the Cogwork issues say about them.
- I did not query the Control store or the telemetry store. That is a different part of #1680.
- The table has 123 rows: 111 issues (113 rows, because #1680 has three cases) and 10 pull requests that have no issue of their own.
