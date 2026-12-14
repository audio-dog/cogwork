# Work items that waited with no Run: the classes that have a Park

Part of [Work items that waited with no Run](./work-items-that-waited-with-no-run.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

A Park is the one record that tells a person to act. Each class below made a Park, so the Board showed
a reason. The question for these classes is not "did the person see a reason". It is "how long did the
item wait, and who was able to end the wait".

"Cw" is the Cogwork Workspace and "Co" is the Colony Workspace. "14 d" is the last 14 days of the
store. Wait times are from the Park to the hand back or the next Claim.

## Counts **[R]**

| ID   | Class                                                           | Parks | 14 d | Items | Median wait | Longest wait | Not cleared | Who ended the wait  |
| ---- | --------------------------------------------------------------- | ----- | ---- | ----- | ----------- | ------------ | ----------- | ------------------- |
| W-01 | A Workflow setting that no Run can satisfy (`PlanRejected`)     | 424   | 0    | 170   | 16.9 h      | 16.9 h       | 419         | person 5            |
| W-02 | The sandbox stopped the gate or a write (`Stuck`)               | 16    | 4    | 11    | 20.9 h      | 6.2 d        | 1           | person 15           |
| W-03 | A dependency install failed in the setup sandbox (`Exhausted`)  | 16    | 16   | 13    | 17 min      | 111 min      | 2           | person 14           |
| W-04 | The Harness stopped (`Exhausted`)                               | 4     | 4    | 4     | 2.1 h       | 2.1 h        | 0           | person 4            |
| W-05 | A push failed, GitHub rate limit in 3 of 4 (`Stuck`)            | 4     | 4    | 3     | 11.2 h      | 28.5 h       | 0           | engine 4            |
| W-06 | A branch that a different worktree used (`Exhausted`)           | 10    | 7    | 7     | 14 min      | 46.2 h       | 5           | engine 4, person 1  |
| W-07 | A branch that diverged from its remote (`WorktreeBlocked`)      | 15    | 15   | 15    | 40 min      | 4.0 h        | 1           | person 14           |
| W-08 | A Git operation in progress, or a second writer on the branch   | 5     | 2    | 4     | 22.5 h      | 47.7 h       | 1           | person 3, engine 1  |
| W-09 | The base of a pull request changed (`Exhausted`, `WriteFailed`) | 8     | 7    | 7     | 27 min      | 2.0 h        | 5           | engine 3            |
| W-10 | The agent stopped and gave a reason (`Stuck`)                   | 27    | 18   | 26    | 17.7 h      | 6.2 d        | 9           | person 16, engine 2 |
| W-11 | A readiness failure, parked as `MissingOperation`               | 10    | 0    | 10    | 10 min      | 2.4 h        | 1           | person 9            |
| —    | Not a fault: `Cancelled` 3, `NoWorkspaceRecognized` 1           | 4     | 3    | 4     | —           | —            | —           | —                   |

Total: 543 Parks, 80 of them in the last 14 days. Without W-01, a Park was made 119 times in 37 days.

## W-01: a Workflow setting that no Run can satisfy

- Between 2026-11-17 23:53 and 2026-11-18 00:19, the engine made 424 Parks on 170 items in 26 minutes.
  418 were on Colony pull requests. **[R]**
- The reason on each: "cursor does not project Skills, so it cannot supply the required Skill". The
  Operation required a Skill, and the Harness of the Operation was Cursor. **[R]**
- 165 of the 170 items got no Claim after that. **[R]**
- Two tickets give the cause. A new check rejected each Run Plan whose Harness does not project Skills
  ([#985](https://github.com/audio-dog/cogwork/issues/985)). And the pull request Triggers did not apply the assignee allowlist, so the
  follow-up Workflow observed the pull requests of each teammate ([#987](https://github.com/audio-dog/cogwork/issues/987)). **[D]**
- This is the maintainer's class "a change to one system that stopped admission in a different system".
- Only a person was able to correct it. The person saw the reason, but as 424 Parks.

## W-02 to W-05: an environment fault

- **W-02.** The agent wrote the code but was not able to run the local gate, or was not able to write
  a file, because the sandbox refused. Items: Cw issues 889, 901, 912, 1048, 1223; Cw pull requests
  966, 973, 977, 995; Co pull requests 31831, 31839. The longest wait is 6.2 days (Cw issue 889). **[R]**
- **W-03.** Two causes. `ERR_PNPM_BAD_PM_VERSION` (7 Parks): the machine got pnpm 12 and the Colony
  project pins pnpm 11.26.0. `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK` (9 Parks): the setup sandbox
  refused the lock directory of pnpm 12. The hand back note of the person gives the cause of the
  second: "regression from #1605. Fixed by #1653". **[R]** So 9 Parks are the maintainer's class "a
  defect in new engine code", and 7 are "a change to one system that stopped admission in a different
  system".
- **W-04.** Four Runs ended at the same minute (2026-12-07 18:15) with "Agent process exited with
  code 1". The hand back note: "The Claude spend limit stopped this Run." **[R]** The Park text did not
  name the spend limit.
- **W-05.** The agent made commits, and the push failed. The engine started the item again when a new
  Trigger event came, 5.6 to 28.5 hours later. No person acted. **[R]**

## W-06 to W-08: the branch or the worktree

- **W-06.** `fatal: '<branch>' is already used by worktree at …`. In 9 of 10 the other worktree was a
  worktree of the maintainer's editor (7) or the main checkout (2). **[R]** 5 Parks were never cleared.
- **W-07.** 15 Parks on 2026-12-08: one at 16:07 and 14 between 19:25 and 19:44, all on the pull
  requests of one Colony stack. A person handed back 14 of them. **[R]** A teammate rebased the stack
  and force pushed each branch ([PR #1686](https://github.com/audio-dog/cogwork/pull/1686)). **[D]**
- **W-08.** "branch 947 has a merge in progress" twice on Cw pull request 966 (47.7 hours), a locked
  `.git/config` once (22.5 hours), and two `Stuck` Parks where the agent found a person at work on the
  same branch. **[R]**

## W-09: the base of a pull request changed

- "The agent did not publish the pull request: pull request #33480 has base rec-4515, but the expected
  base is rec-4512" and two more of that form, on 2026-12-08. The engine started the item again 2
  minutes to 2 hours later. **[R]**
- `WriteFailed` 4 times: "head 939 is not ahead of origin/main", a rejected push, and two "invalid
  target" on pull requests that were merged before the action plan ran. None was cleared. **[R]**

## W-10: the agent stopped and gave a reason

This is the maintainer's class "an agent that reported an unmet precondition, or asked a person to
act, and did no more", in the cases where the agent set `stuck: true`.

| Sub-class                                                    | Parks | Examples                                                     |
| ------------------------------------------------------------ | ----- | ------------------------------------------------------------ |
| A precondition was not met, or the brief said "stop and ask" | 7     | Cw issues 1111, 1113, 1116, 1130, 1139, 1601, 1646           |
| Nothing to do: the work was done, or the item is a duplicate | 7     | Cw issues 53, 61, 103, 1073, 1123, 1129; Co issue PROD-8059  |
| The gate did not finish in the Run                           | 5     | Cw issues 881, 910, 1304; Co issue REC-4506                  |
| A failed check that the agent was not able to correct        | 4     | Cw pull requests 1183, 1228; Co 33415, 33467                 |
| Other                                                        | 4     | Cw pull requests 973, 1297; Cw issue 1076; Co issue REC-4517 |

- The person saw the reason for each. The median wait was 17.7 hours. For the 7 Parks of the first
  row it was 64 minutes.
- Cw issue 1601 waited 46.4 hours for two pull requests to merge. The engine was not able to see that
  the precondition became true. A person handed it back with the note "The prerequisites are on main
  now". **[R]**

## W-11: a readiness failure, parked as `MissingOperation`

- 8 of the 10 Parks are at 2026-11-04 17:06. **[R]** The Claude Code login expired, the Harness preflight
  failed, and the engine parked each item with the reason `MissingOperation`. A new login did not
  bring the items back ([#892](https://github.com/audio-dog/cogwork/issues/892)). **[D]**
- The Park of 2026-11-11 22:03 came from a network loss of 13 minutes ([#935](https://github.com/audio-dog/cogwork/issues/935)). **[D]**
- The Park gave a wrong reason: "The published Workflow no longer has this Operation". A person handed
  back 9 of the 10, most in about 10 minutes.

## What a hand back shows

A person made 83 hand backs in 37 days. 55 have a note. The notes show that the person did the
diagnosis outside Cogwork: "Worktree setup failed on pnpm 12's /tmp lock directories", "The Claude
spend limit stopped this Run", "This PR is merged. Its work is on main", "Colony moved from the
stacked follow-up to the non-stacked follow-up". **[R]**
