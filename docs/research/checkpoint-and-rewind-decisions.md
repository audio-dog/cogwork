# Prototype: the checkpoint and the rewind — decisions that must change

A part of [Prototype: the checkpoint and the rewind](checkpoint-and-rewind.md). Date: 2026-12-17.

The IDs are of
[the resolution of "Grill: Git in the chat"](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7747664764).
"Sys" is the system of the decision: **S** shared. Each row here is shared.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The log of
each fact is in the findings of its folder (see the links at the end).

## Four decisions change, and one gets an addition

| ID    | Sys | Before                                                                                                    | After                                                                                                                                                                                                                                                                                       | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----- | --- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GC-40 | S   | The capture uses a temporary index.                                                                       | **The capture keeps the index of its last capture,** and the next capture starts from it. If there is none, it starts from a copy of the index of the person, then from `HEAD`. The build copies the check of t3code that a kept index is not stale.                                        | With 100,000 files, a capture whose index is not current took about 5 to 9 s, and 10 to 51 s on a loaded machine. A later capture from the kept index took 254 to 452 ms [R]. A capture does not write to the index of the person, so without the kept index each turn pays that time again [R]. t3code keeps the index of the last capture, one for each checkpoint scope, with a stale check [S, `vcs/checkpointCaptureIndex.ts:12-16`]. The prototype has no stale check: a file that becomes ignored after a capture stays in the next checkpoint [R]. |
| GC-42 | S   | The first checkpoint has 5 seconds.                                                                       | **An addition, no change:** the capture at the end of a turn does not have the limit of 5 seconds. It runs to its end, and it writes the kept index. In a large Repository the capture before the first turn can pass the limit, and the first turn then shows no diff.                     | A capture that stops at the limit keeps no index [S, R]. If each capture had the limit, a large Repository would never get a checkpoint [I]. In t3code only the capture before a turn has the limit [S, `orchestration-v2/CheckpointService.ts:41`, `:422`].                                                                                                                                                                                                                                                                                               |
| GC-53 | S   | A restore changes only the files and the index.                                                           | **A restore sets the files to the checkpoint, and it sets the index to `HEAD`.** Nothing is staged after it. A change that the person staged does not stay staged, and the dialog says this. **Cogwork makes the check "no turn runs" itself,** in one sequence with the send of a message. | A checkpoint is a tree: it holds no index [R]. With the index at the checkpoint, each file that is different from `HEAD` shows as staged [R]. t3code ends its restore with `git reset` [S, `vcs/GitVcsDriver.ts:2409-2632`]. Codex does not refuse `thread/revert` while a turn runs: it stops the turn [R]. `@tanstack/ai-harness` accepts a revert immediately after a send [R].                                                                                                                                                                         |
| GC-52 | S   | The Session of the Harness uses the call of the Harness when its adapter declares one.                    | **Each Harness has its own way, and each way has a condition** (see the next section). **On Claude Code and on Cursor, Cogwork must prevent a resume of the conversation as it was before the rewind.**                                                                                     | Claude Code has no call: it has a launch option [S, R]. Codex refuses a Codex thread that is not paginated [R]. On Claude Code a plain resume brings the removed turns back until a turn ends in the rewound process [R]. On Cursor a resume of the earlier agent does [R]. On Codex a new process has the rewound conversation [R]; the removed text stays in an older rollout file [R].                                                                                                                                                                  |
| GC-21 | S   | The call ends the Harness process, and the next process starts in the new folder and resumes the Session. | The same, and then **Cogwork sends a message to the new process.** The agent does not continue by itself.                                                                                                                                                                                   | On Claude Code, no turn starts after the resume with no message (14 of 14 checks) [R]. On Codex the agent wrote nothing in 6 seconds [R]. With a message, the agent completed the work in the worktree folder on the two Harnesses [R]. Cursor did not run: the ticket names Claude Code and Codex.                                                                                                                                                                                                                                                        |

## The rewind of the conversation on each Harness (GC-52)

The history mode of a Codex thread is `paginated` or `legacy`. A **paginated** Codex thread gives
its turns in pages (`thread/turns/list`). An **ephemeral** Codex thread has no rollout file.

| Harness     | How                                                                                                                                         | Conditions                                                                                                                                                                                                                                                                                                                                                                                          | Label  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Claude Code | Cogwork ends the idle process. The next turn starts a process with `resume` and `resumeSessionAt` (the CLI flag `--resume-session-at`).     | The value is the uuid of the last entry of the last kept turn. An assistant `tool_use` entry is a wrong value: after it, a later plain resume knew the removed fact again. **The CLI stores the rewind only when a turn ends in that process,** so Cogwork must keep the rewind point until then (not run). A rewind before the first message is a process with no `resume`, with a new session id. | [R, S] |
| Codex       | One call on the live Session: `thread/revert { threadId, beforeTurnId }`. The process stays. Codex stores the rewind when the call returns. | The Codex thread must be loaded (`thread/resume` first), paginated, and not ephemeral. If not, Codex refuses and nothing changes. Cogwork then uses a new Session with a portable handoff [I]. The unit is the turn of Codex: a steer is a part of its turn. A rewind before the first message is the same call.                                                                                    | [R, S] |
| Cursor      | A new Session with a portable handoff of the part that stays (PH-82). `@cursor/sdk` 1.6.0 has no call for a rewind [S].                     | The agent of the earlier Session stays in the local store of the SDK. A resume of its id answered with the removed fact. Cogwork deletes that agent, or it marks the Session.                                                                                                                                                                                                                       | [R, S] |

**"Declared is not reachable" is true today.** `@tanstack/ai-claude-code` passes only `--resume`
[S], and `@tanstack/ai-codex` runs `codex exec`, which has no `thread/revert` [S]. The adapters that
Cogwork owns (ADR 0071, in pull request #1754) need: an option for the rewind point on Claude Code,
and the app-server connection with the turn id of each turn on Codex.

## One new decision: how Cogwork hides the later messages in its log

**A Cogwork session plugin makes the cut. Cogwork does not use `session.revert`.** The decision,
its reasons, and what the log holds for a turn that a rewind removed are in
[The rewind in the log of Cogwork](checkpoint-and-rewind-decisions-log.md).

## Open points that have an answer now

| Point                                                                                                    | Answer                                                                                                                                                                                                                                         | Label |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| GC-40: "The `snapshots()` plugin of `@tanstack/ai-harness` records nothing for an external Harness [I]." | Confirmed. No `tanstack/snapshots:step` record after a turn of a scripted external adapter, and after a real Claude Code turn that wrote a file. A control with a tool phase of `chat()` gave one record. The cause is the missing tool phase. | [R]   |
| GC-40: "the Cursor SDK has no rewind [S, `@cursor/sdk` 1.5.5]"                                           | The same for `@cursor/sdk` 1.6.0.                                                                                                                                                                                                              | [S]   |
| GC-A5: how the agent continues after `thread-move`                                                       | The Tool call gets an error result (Claude Code) or "aborted" (Codex) in the native conversation. A message makes the agent continue. On Claude Code, the variable `CLAUDE_CODE_RESUME_INTERRUPTED_TURN=1` also does.                          | [R]   |
| GC-A6: a rewind is refused while a turn runs                                                             | `@tanstack/ai-harness` refuses a revert while a turn runs, but it accepts one immediately after a send. Codex does not refuse: it stops the turn. With the cut of Cogwork, no package makes the check. Cogwork makes it (GC-53 above).         | [R]   |
| GC-43: a turn diff in a shared folder                                                                    | Confirmed. The turn diff holds each change in the folder between its two checkpoints. The stored list is the authority: a list that was calculated again after the folder came back was different.                                             | [R]   |
| GC-16, GC-34, GC-50, GC-54                                                                               | Confirmed with no change.                                                                                                                                                                                                                      | [R]   |

## Points for the maintainer

1. **A submodule (GC-41).** The capture of a Repository does not hold the files of a submodule: the
   checkpoint has one commit entry for it [R]. A capture and a restore in the folder of the
   submodule work [R]. t3code takes a checkpoint in each submodule [S]. The Project file has a
   submodule mode (ADR 0069). The proposal: each submodule that is in the worktree folder is one
   more Repository for the capture and for the restore. It did not run as one call.
2. **`git push --mirror` sends the checkpoints** [R]. `git push --all` does not, and a clone does
   not get them [R]. A checkpoint holds each file that is not ignored, also a file that is not
   tracked. The security document can say this.
3. **A staged change after a restore (GC-53).** The proposal copies t3code: nothing is staged after
   a restore, and the dialog says so.
4. **On Codex, the process does not have to end for `thread-move`.** `turn/interrupt`, then
   `turn/start` with `cwd`, moved the Session in the same process, also with the sandbox
   `workspace-write` [R]. `thread/settings/update` does not move a turn that runs [R]. The proposal
   keeps GC-21 as it is (a new process on each Harness), because one way for the two Harnesses is
   simpler.

## Decisions of other grills

- **Portable handoff (PH-40, PH-41, PH-51).** Case 14 shows three points. They are in
  [For other tickets](checkpoint-and-rewind-for-other-tickets.md).
- **Storage and streaming (SS-52, SS-60).** The fold gets one rule for the rewind event, and the
  proof of the build gets a rewind case. With the cut of Cogwork, SS-31 and SS-53 hold. With
  `session.revert` they do not hold after a crash between the two writes.

## The findings

- [Git](checkpoint-rewind-probes/git/FINDINGS.md)
- [Claude Code](checkpoint-rewind-probes/claude/FINDINGS.md)
- [Codex](checkpoint-rewind-probes/codex/FINDINGS.md)
- [Cursor](checkpoint-rewind-probes/cursor/FINDINGS.md)
- [The log of `@tanstack/ai-harness`](checkpoint-rewind-probes/session/FINDINGS.md)
