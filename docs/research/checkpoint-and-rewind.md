# Prototype: the checkpoint and the rewind

Date: 2026-12-17. Ticket:
[Prototype the checkpoint and the rewind: the capture on a hidden ref, the turn diff, the restore, and the conversation on each Harness](https://github.com/audio-dog/cogwork/issues/1741).

This note reports the test of the decisions GC-16, GC-21, GC-34, GC-40 to GC-43 and GC-50 to GC-54
of
[the resolution of "Grill: Git in the chat"](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7747664764)
(ADR 0067). The code is in `docs/research/checkpoint-rewind-probes/` on this branch. It is a
prototype: it does not go to `main`. This prototype is for the shared layer: it serves a chat thread
and the thread of a Run in the same way.

## The terms

- A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor.
  The package `@tanstack/ai-harness` is a different thing: this note writes its name in full.
- A **Session** is the conversation of one Harness inside a thread. The **native conversation** is
  the copy of the conversation that the Harness keeps itself.
- A **checkpoint** is a copy of the files of one Repository that Cogwork saves at a turn, as a
  commit on a hidden ref (`refs/cogwork/checkpoints/…`).
- The **turn diff** is the difference of two checkpoints.
- A **restore** sets the files of a Repository to a checkpoint.
- A **rewind** takes the conversation of a thread back to a sent message. With "Revert files too",
  it also restores the files.
- The **kept index** is the index file of the last capture in a Repository. The next capture starts
  from it.
- The **log** is the session log of `@tanstack/ai-harness` for one thread. A **client** follows the
  log by cursor. The **fold** is the function that makes the timeline from the events of the log.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The answer

**Yes, with changes to four decisions, one addition, and one new decision.** Each of the 19 cases
ran. No case shows that a decision cannot be built. The four are GC-21, GC-40, GC-52 and GC-53. The
addition is to GC-42. The new decision is how Cogwork hides the later messages in its log.

- **The checkpoint works as GC-40 decided it.** The capture changes nothing that the person sees.
  In a Repository of 100,000 files a capture is fast only when its index is current: if not, it took
  about 5 to 9 seconds. So the capture must keep the index of its last capture, as t3code does.
- **The turn diff works on each Harness.** It holds the file of an edit tool and the file of a shell
  command, with the correct line counts. On Codex and on Cursor the Harness itself reports no file
  for a shell command, so only the checkpoint shows that change.
- **The restore works as GC-53 and GC-54 decided it,** with one correction: the index is equal to
  `HEAD` after a restore, not to the checkpoint.
- **The rewind of the conversation works on each Harness, in three different ways.** Claude Code:
  a new process with a launch option. Codex: one call on the live Session. Cursor: a new Session
  with a portable handoff. No adapter of TanStack AI can do the first two today.
- **The log of Cogwork can hide the later messages.** `session.revert` of `@tanstack/ai-harness`
  can lose its public event at a crash, it has a redo, and it cannot remove the first message. A cut
  that a Cogwork plugin makes has none of the three. Each way needs one new rule in the client.
- **The `snapshots()` plugin records no step for an external Harness adapter.** The inference of
  GC-40 is now a fact.
- **`thread-move` in the middle of a turn works on Claude Code and on Codex.** The agent does not
  continue by itself: Cogwork must send a message.

The changes are in [Decisions that must change](checkpoint-and-rewind-decisions.md).

## What ran on

| Thing                  | Version                                                                      |
| ---------------------- | ---------------------------------------------------------------------------- |
| Git                    | 2.50.1 (Apple Git-155), macOS, APFS                                          |
| Claude Code            | CLI 2.1.351, Claude Agent SDK 0.3.347, model `haiku`                         |
| Codex                  | `codex app-server` of Codex CLI 0.178.0, model `gpt-6-luna`, effort `low`    |
| Cursor                 | `@cursor/sdk` 1.6.0, local runtime, models `composer-2.5` and `gpt-5.4-mini` |
| `@tanstack/ai-harness` | 0.8.0 with the Cogwork patch; `@tanstack/ai` 1.12.0                          |
| Node.js                | 26.13.0                                                                      |
| References             | t3code at `61ee644f`; the Codex source at `30c23de` (not the tag of 0.178.0) |

Each Harness case used a new Git repository in a temporary folder. Each Harness case ran one time,
or a small number of times, on a small model of the Harness. One run is not a rate: a case that passed one time can fail a later
time. The Git cases ran two times, with the same result.

## The three calls

The Git module has three calls: `capture`, `diff` and `restore`. The file
[Git: the three calls, with their Git commands](checkpoint-rewind-probes/git/FINDINGS-calls.md) has
each command as it ran. In short:

| Call      | Git commands                                                                                                                                          |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `capture` | With `GIT_INDEX_FILE` set to a temporary index: `git add -A -- .`, `git write-tree`, `git commit-tree <tree> -p <HEAD>`. Then `git update-ref <ref>`. |
| `diff`    | `git diff --numstat -z <from>^{commit} <to>^{commit}`. When `HEAD` moved in the turn, the reflog of `HEAD` finds the commits that a pull brought.     |
| `restore` | `git restore --source <commit> --worktree --staged -- .`, then `git clean -fd -- .` (4 passes at most), then `git reset --quiet -- .`.                |

## The table of the cases

A number such as "20 of 20" is the count of the checks of one driver that passed.

| Case | Decision     | Result                                                                                                                                                                                                                                                                                                                                                                                | Label    |
| ---- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1    | GC-40        | **Passed.** The capture makes a commit on `refs/cogwork/checkpoints/…`. The index, `HEAD`, the branch, the stash and `git status` do not change. An untracked file is in the checkpoint. An ignored file is not.                                                                                                                                                                      | [R]      |
| 2    | GC-42        | **Passed, with a condition.** This repository: 219 ms for the first capture, 95 to 199 ms for a later one. 100,000 files: 366 ms with a current index, 4.9 to 9.2 s if not (10 to 51 s on a loaded machine), and 254 to 452 ms for a later capture from the kept index.                                                                                                               | [R]      |
| 3    | GC-41        | **Passed.** Each Repository of a worktree folder gets one checkpoint. A submodule is one commit entry in the checkpoint of its parent, and its files are not in it.                                                                                                                                                                                                                   | [R]      |
| 4    | GC-40        | **Passed.** With a staged change, and with a merge in progress, the capture changes nothing. The person completes the merge after the capture.                                                                                                                                                                                                                                        | [R]      |
| 5    | GC-42        | **Passed.** A capture that fails or that passes its time limit is data for the caller. The Git process stops, no ref is made, and the next capture is correct.                                                                                                                                                                                                                        | [R]      |
| 6    | GC-43        | **Passed on Claude Code (20 of 20), Codex (11 of 11) and Cursor.** The edit tool file and the shell command file are in the turn diff with the correct counts. A turn with no tool call has an empty diff.                                                                                                                                                                            | [R]      |
| 7    | GC-43        | **Passed.** The files of a pull are not in the turn diff, for a fast-forward, a merge commit and a rebase.                                                                                                                                                                                                                                                                            | [R]      |
| 8    | GC-43        | **Ran.** The turn diff of a thread holds each change in the folder between its two checkpoints, also the change of a different thread. A checkpoint cannot tell which thread changed a file.                                                                                                                                                                                          | [R]      |
| 9    | GC-53        | **Passed, with one correction.** The files are equal to the checkpoint. The index is equal to `HEAD`. `HEAD` and the branch do not move, and the later commit stays.                                                                                                                                                                                                                  | [R]      |
| 10   | GC-54        | **Passed.** The second Repository fails, and the first one gets its files of before the rewind again.                                                                                                                                                                                                                                                                                 | [R]      |
| 11   | GC-50        | **Passed.** Alone on the worktree folder: available. A second thread: not available. An idle side chat that changed no file: available. A Subagent thread that ended: available.                                                                                                                                                                                                      | [R]      |
| 12   | GC-52        | **Passed (28 of 28).** After `resume` with `resumeSessionAt`, the agent does not know the fact of the removed turn, and it knows the fact of the kept turn. It is a launch option, so the live process ends.                                                                                                                                                                          | [R]      |
| 13   | GC-52        | **Passed (21 of 21).** `thread/revert` works on the live Session. A thread that is not paginated: Codex refuses the call, and nothing changes. A call while a turn runs is **not** refused.                                                                                                                                                                                           | [R]      |
| 14   | GC-52, PH-82 | **Passed.** `@cursor/sdk` has no call for a rewind. A new Session with a handoff of the kept part knows the kept fact and the file, and it says UNKNOWN for the removed fact. A second rewind gives the same handoff. The agent obeys a standing instruction of the kept part (12 of 12 replies).                                                                                     | [R], [S] |
| 15   | SS-20        | **Ran, with one defect of `session.revert`.** A client gets the rewind as one public event, and its fold needs a new rule. A later turn does not bring the hidden messages back. No record is deleted. After a restart the rewind stands. A crash between the two writes of `session.revert` loses the event. A cut that a Cogwork plugin makes does not have this defect (19 of 19). | [R]      |
| 16   | GC-40        | **Confirmed: no step.** After a turn of an external Harness adapter the log has no `tanstack/snapshots:step` record, with a scripted adapter and with real Claude Code. A control with a tool phase of `chat()` has one.                                                                                                                                                              | [R]      |
| 17   | GC-21        | **Passed on Claude Code (16 of 16) and Codex (9 of 9).** The new process resumes the Session in the worktree folder. The agent continues only after a message. On Codex the process does not have to end.                                                                                                                                                                             | [R]      |
| 18   | GC-16        | **Passed.** The checkpoints stay after the removal of the folder. The folder comes back from its local branch. A file that was not committed comes back only with a restore of the last checkpoint.                                                                                                                                                                                   | [R]      |
| 19   | GC-34        | **Ran.** The delete of the refs frees no disk space at once. `git gc` with the default settings kept the objects, and `git gc --prune=now` removed them [R]. The default age for a removal is 2 weeks [D].                                                                                                                                                                            | [R]      |

Each row has its logs and its facts in the findings of its folder:

- Cases 1 to 5, 7 to 11, 18 and 19: [Git](checkpoint-rewind-probes/git/FINDINGS.md).
- Cases 6, 12 and 17 on Claude Code: [Claude Code](checkpoint-rewind-probes/claude/FINDINGS.md).
- Cases 6, 13 and 17 on Codex: [Codex](checkpoint-rewind-probes/codex/FINDINGS.md).
- Cases 6 and 14 on Cursor: [Cursor](checkpoint-rewind-probes/cursor/FINDINGS.md).
- Cases 15 and 16: [the log of `@tanstack/ai-harness`](checkpoint-rewind-probes/session/FINDINGS.md).

## The parts of this note

- [Decisions that must change](checkpoint-and-rewind-decisions.md)
- [The new decision: the rewind in the log of Cogwork](checkpoint-and-rewind-decisions-log.md)
- [For other tickets: the Harness test set, the portable handoff, and the files of the Git module](checkpoint-and-rewind-for-other-tickets.md)
- [What is not verified](checkpoint-and-rewind-not-verified.md)
- [What the log holds for a turn that a rewind removed](checkpoint-and-rewind-decisions-log.md)
- [The probes: the layout, and how to run them](checkpoint-rewind-probes/README.md)
