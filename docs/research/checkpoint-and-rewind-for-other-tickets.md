# Prototype: the checkpoint and the rewind — for other tickets

A part of [Prototype: the checkpoint and the rewind](checkpoint-and-rewind.md). Date: 2026-12-17.

Labels: **[R]** ran, **[S]** read in source, **[I]** inference.

## For "Grill: the test set that each Harness must pass"

Ticket: [Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).
These are cases 6 and 12 to 15 as checks for the test set. The end of each check says if it ran in
this prototype. "Ran" means: it ran and passed, on the Harness that the text names. "Not run" means:
the check is a proposal, and the prototype has no log for it.

**The turn diff (case 6). For each Harness.**

1. One turn changes one file with the edit tool and one file with a shell command. The turn diff of
   the two checkpoints holds the two files and no other file. Ran on the three Harnesses.
2. The line counts of each file are equal to the counts of the patch text. Ran on the three
   Harnesses.
3. A file that a shell command made, and that is not tracked, is in the turn diff. Ran on Claude
   Code only.
4. `HEAD` and the branch do not move, and nothing is staged. `HEAD` ran on the three Harnesses.
   "Nothing is staged" ran on Claude Code and Cursor.
5. A turn with no tool call has an empty turn diff, and its two checkpoints have the same tree. Ran
   on the three Harnesses.
6. The check does not use the file events of the Harness. Codex and Cursor gave no file for a
   change of a shell command, and Codex gave none for `apply_patch` inside a longer shell command.
   Ran.

**The rewind of the conversation. For each Harness, by the capability that its adapter declares.**

7. After three turns, a rewind to the end of turn 1. In the next turn the agent does not know a fact
   of turn 2, and it knows a fact of turn 1. Ran on the three Harnesses.
8. No file of the working folder changes at the rewind of the conversation. Ran on Claude Code and
   Codex.
9. A second rewind gives the same result. Ran on Codex (three rewinds) and on Cursor (two rewinds to
   the same point).
10. A new process after the rewind has the rewound conversation, also when no turn ran between the
    rewind and the end of the process. Ran on Codex. On Claude Code the opposite ran: with no turn,
    a plain resume has the removed turns. So the adapter must give the rewind point again, and that
    did not run.
11. A rewind before the first message: the agent knows no fact of the conversation. Ran on Claude
    Code and Codex. Not run on Cursor.
12. A rewind while a turn runs: Cogwork refuses it before it calls the Harness. Not run.

**A Harness with a launch option (case 12, Claude Code).**

13. The next turn starts a new process with `resume` and `resumeSessionAt`. The session id does not
    change. Ran.
14. The rewind point is the last entry of a turn. The adapter refuses a point that is an assistant
    `tool_use` entry. Not run: the probe adapter has no such check. What ran is the cause: after a
    rewind to such an entry, a later plain resume knew the removed fact again.
15. A later plain resume, after one turn ended in the rewound process, does not know the removed
    fact. Ran.
16. An unknown rewind point gives an error of the process (`error_during_execution`), and the
    adapter reports it as data. The error ran, on the SDK with no adapter. The report as data did
    not run.

**A Harness with a call on the live Session (case 13, Codex).**

17. `thread/revert` leaves the id of the Codex thread and the process as they are.
    `thread/turns/list` gives only the kept turns. Ran.
18. A Codex thread that is not paginated, or that is ephemeral: the Harness refuses the call, the
    conversation does not change, and the next turn works. Ran. The adapter then changes to a new
    Session with a portable handoff. Not run.
19. A Codex thread that the process did not load: the call is refused until `thread/resume`. Ran.
20. An unknown turn id gives "turn not found", and the conversation does not change. Ran.

**A Harness with no call (case 14, Cursor).**

21. The rewind starts a new Session. Its first prompt is the portable handoff, then "User message:",
    then the message. Ran.
22. The portable handoff holds no fact of a removed turn, and it is in the budget. Ran.
23. A second rewind to the same point gives a portable handoff with the same bytes. Ran.
24. The new Session does not do a task of the history again. Ran.
25. Cogwork does not resume the earlier Session. Not run. What ran is the cause: a resume of the
    earlier agent of Cursor answered with the removed fact.
26. Report, and do not assert: if the agent obeys a standing instruction of the kept part. Ran: it
    did, in 12 of 12 replies.

**The log of Cogwork (case 15). For the session layer, with a scripted adapter and with one real
Harness.**

27. After a rewind, the transcript has only the kept messages, and the fold of the events from
    cursor 0 is equal to the transcript. Ran.
28. A client that continues from its last cursor gets the rewind as one event, and its fold is equal
    to the transcript. Ran.
29. The rewind deletes no row and changes no row. The cursor only increases. Ran.
30. The next turn gives the adapter only the kept messages and the new message. Ran.
31. After a daemon restart, between the rewind and the next turn and after the next turn, the two
    equalities of checks 27 and 28 hold. Ran.
32. A stop of the daemon between the two writes of the rewind: at the next open, the fold is equal
    to the transcript. With `session.revert` this check ran and failed. With the cut of Cogwork, the
    stop in the same moment lost nothing; the repair for a stop between its two writes did not run.
33. A rewind before the first message gives an empty transcript. Ran with the cut of Cogwork.
34. A rewind while a turn runs, with a queued message, or with an open request, is refused. Ran
    with `session.revert`. Not run with the cut of Cogwork, which has no such check: Cogwork builds
    it.

**`thread-move` (case 17), for the same ticket.** It is not in the list of the ticket, and the
adapter test needs it. These ran on Claude Code and Codex: after the move, the working folder of the
next tool call is the worktree folder; the session id, or the id of the Codex thread, does not
change; the agent continues after one message; a change that was not committed stays in the Project
folder.

## For the portable handoff

The ticket text gives this report to
[Prototype the portable handoff on each Harness](https://github.com/audio-dog/cogwork/issues/1744).
That ticket closed on 2026-12-17, before this note. It did not run the rewind on Cursor. So the
changes are a dated comment on
[Grill: portable handoff](https://github.com/audio-dog/cogwork/issues/1712), with a pointer from the
prototype ticket.

Case 14 is decided as PH-82. It ran on Cursor with a portable handoff that the driver wrote by hand
in the form of PH-40 and PH-41. The full list of 19 points is in
[Cursor: what case 14 needs from a handoff](checkpoint-rewind-probes/cursor/FINDINGS-handoff.md).
In short:

| Need                                                                                                                                                                                                                                                                                                                                                                                                                       | Label |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| The covered part is the kept part only: no item of a removed turn. The agent said UNKNOWN for each removed fact.                                                                                                                                                                                                                                                                                                           | [R]   |
| No reference to an item of a removed turn, and no `thread-read` result of one.                                                                                                                                                                                                                                                                                                                                             | [I]   |
| These item kinds were sufficient: the message of the person, a command with its exit code and the end of its output, the reply, and the paths of the changed files.                                                                                                                                                                                                                                                        | [R]   |
| The list of changed files comes from the stored turn diff (GC-43), so the selection function needs it as an input.                                                                                                                                                                                                                                                                                                         | [R]   |
| The selection reads the timeline, where a message of the person has no portable handoff text. If not, a second rewind puts a portable handoff inside a portable handoff.                                                                                                                                                                                                                                                   | [I]   |
| The selection is a pure function: the same point gave the same bytes.                                                                                                                                                                                                                                                                                                                                                      | [R]   |
| The header says: the cause is a rewind, the last turn that stays, that later turns were removed, and that the agent must not guess what they held.                                                                                                                                                                                                                                                                         | [R]   |
| **PH-40: the sentence about instructions is not true for a rewind.** With it, the agent obeyed a standing instruction of the kept part in 12 of 12 replies. A stricter sentence stopped `composer-2.5` in 1 of 3 runs, and `gpt-5.4-mini` in 1 of 1. For a rewind the correct text is: the history is not a new request, a task of the history must not run again, and a standing instruction of the person still applies. | [R]   |
| **PH-41: the sentence about the files is not correct after a restore.** The portable handoff needs the result of the file restore as an input: restored, not restored, or no checkpoint. It names a Repository that the rewind skipped (GC-54). No run used the sentence of PH-41 after a rewind.                                                                                                                          | [I]   |
| **PH-51: the Session record needs a mark "ended by a rewind".** PH-51 has a mark only for a lost native conversation. On Cursor, a resume of the earlier agent answered with the removed fact. On Claude Code, a plain resume has the removed turns until a turn ends in the rewound process. On Codex a resume has the rewound conversation.                                                                              | [R]   |
| PH-32: the estimate was 394 tokens for a portable handoff of 1,576 bytes, and the measure gives about 420 tokens. This agrees with [the correction of PH-32](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7820477624): the estimate against the setting is 2 % to 5 % low.                                                                                                                                | [I]   |
| The event of the portable handoff (PH-50) needs the cause "rewind", the two Sessions, the covered part, and the result of the file restore.                                                                                                                                                                                                                                                                                | [I]   |

The other Harnesses use the portable handoff for a rewind only as a fallback: Codex for a Codex
thread that is not paginated or that is ephemeral [I]. Claude Code did not need it in this
prototype.

## For "Grill: what the rework deletes, and the target code structure"

Ticket: [Grill: what the rework deletes, and the target code structure](https://github.com/audio-dog/cogwork/issues/1532).
The table of modules puts checkpoints in the module `git` ("The `Git` service, worktree folders,
checkpoints, the Branch lease"), and "the checkpoint at each turn" in the module `threads`.

The files of the Git module of the prototype, in `docs/research/checkpoint-rewind-probes/git/`:

| File                           | Lines | Content                                                                                                | Module in the build |
| ------------------------------ | ----- | ------------------------------------------------------------------------------------------------------ | ------------------- |
| `checkpoint.ts`                | 244   | `capture`, `diff`, `diffText`, `restore`, `hasCheckpoint`, `deleteRefs`                                | `git`               |
| `checkpoint-git.ts`            | 69    | The runner of one `git` command, and `CheckpointError` (`timeout`, `git-failed`, `missing-checkpoint`) | `git`               |
| `checkpoint-numstat.ts`        | 39    | The parser of `git diff --numstat -z`                                                                  | `git`               |
| `checkpoint-authored-paths.ts` | 78    | The paths that the work changed when `HEAD` moved in the turn                                          | `git`               |
| `checkpoint-folder.ts`         | 88    | `captureFolder` and `restoreFolder`: each Repository of a working folder, and the time limit           | `git`               |
| `revert-rule.ts`               | 53    | The rule of GC-50 as one pure function of thread facts                                                 | `threads`           |
| `checkpoint-promise.ts`        | 31    | A Promise form for the drivers of the prototype. It does not go to the build.                          | none                |

What the build changes:

- `checkpoint-git.ts` goes. The calls use the `Git` service of the engine, which is the one Git
  module (GC-60). `CheckpointError` stays, as a `Schema.TaggedError` with a `reason`.
- The module `threads` calls `captureFolder` before the first turn and at the end of each turn, and
  it stores the list of files with the turn (GC-43). `git` does not know a thread: the caller gives
  the ref.
- The name of a ref is `refs/cogwork/checkpoints/<thread>/<turn>` in the prototype. The ref of
  "before the rewind" is a second name below the same prefix.
- The kept index gets the stale check of t3code, and one index for each thread in place of one for
  each Git folder [S, `vcs/checkpointCaptureIndex.ts`].
- `revert-rule.ts` needs these facts of each thread that points at the folder: deleted, a live
  Session, the activity, the relation (side chat or Subagent), a file change in its record, ended.
- The first six files of the table have 571 lines. t3code has about 1,400 lines for the same calls,
  and one more file for its kept index, because it also handles a sparse checkout, Git LFS, a
  submodule and Windows [S, `vcs/GitVcsDriver.ts:1189-2633`]. The build adds what Cogwork supports.

No file of `main` is deleted by this prototype. The deletion list of the Git grill stays.
