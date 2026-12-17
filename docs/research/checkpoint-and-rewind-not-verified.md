# Prototype: the checkpoint and the rewind — what is not verified

A part of [Prototype: the checkpoint and the rewind](checkpoint-and-rewind.md). Date: 2026-12-17.

Each findings file has its full list. This file has the points that a build ticket must know.

## How the evidence was made

- **Two sessions.** The first session wrote the drivers and ran each case. It stopped before it
  wrote the result note. The second session ran the Git cases and the scripted cases of the log
  again, with the same results. It did not run a Harness case again: it checked each claim of the
  findings against the log line or the source line, and it corrected each sentence that the evidence did not support (22 in the three reports of the check).
- **The Codex findings** were written by the second session from the 11 logs of the first session
  and from the source. One read with no model call was added.
- **One run is not a rate.** Each Harness case ran one time, or a small number of times, on a small model of the Harness. The fact about the standing instruction on Cursor comes from 3 runs (12 replies), and the fact
  about the stricter sentence from 4 runs.
- **One log is an extract.** The first run of case 14 has only its prompts and its replies in the
  repository (`cursor/out/14-strict-sentence-run.log`).
- **The log of the loaded timing run is not in the repository.** The second run wrote the file
  again. The numbers of the loaded run are in the Git findings.

## Git

- Windows and Linux. Each case ran on macOS.
- A sparse checkout, Git LFS, a file filter, and long paths. t3code has code for each.
- A submodule and a nested Repository as a part of the capture of the parent.
- A Repository with more than 100,000 files, and a slow file system.
- A crash in the middle of a capture: the temporary index file stays, and nothing removes it.
- A restore that fails in the middle of one Repository, when Cogwork also cannot put it back.
- Two threads that write the kept index at the same time: the result was correct, and the time was
  not measured.

## The rewind of the conversation

- **Claude Code.** A rewind while a turn runs or while background work runs. A conversation that
  was compacted. The uuid of an entry of a Subagent. Where Cogwork keeps the rewind point across a
  daemon stop. A second try after the error `No message found`. Models other than Haiku. The
  variants of the rewind point ran on copies of the session file with new ids.
- **Codex.** A thread with a compaction. The elicitation path under `workspace-write`: no request
  reached the adapter in the two runs. What the model gets for the open tool call after a process
  kill (read in source only). A model other than `gpt-6-luna`. The source that was read is not the
  source of the release that ran.
- **Cursor.** The model `default`. The sentence of PH-41 about the files after a rewind. The effect
  of the sentence "do not guess" alone. A handoff that is near the budget of 16,000 tokens.

## The log of Cogwork

- **The repair after a crash between the two writes of a rewind,** for `session.revert` and for the
  cut of Cogwork. Neither ran.
- The SQLite store of the probe is a port of the memory store of `@tanstack/ai-persistence`. The
  conformance suite did not run on it, and the Thread store of the build is a different store.
- A rewind in a thread with tool turns, with a Subagent, with a compaction, or with an open request
  (`requires_action`).
- The idle check and the hold that Cogwork must do for its own cut.

## `thread-move`

- A call of a Cogwork Tool from the new process, through the tool bridge. Only the wiring ran.
- A second `thread_move` call in one turn.
- Claude Code with the Tool behind `ToolSearch`, on the last driver. In an earlier driver the agent
  made the file before the move.
- A move while a Subagent or background work runs.

## What the runs left on the machine

- Codex: 45 rollout files of probe threads in `~/.codex/sessions/2026/12/17/`, with the originator
  `cogwork_checkpoint_rewind_probe`.
- Claude Code: session files of the probe threads below `~/.claude/projects/`, for folders in
  `/tmp/wf1741/claude/`.
- Cursor: no agent in the store of the person. Each run used a store in its own temporary folder.
- Temporary folders: `/tmp/wf1741/` (about 580 MB, of which the Repository of 100,000 files is the
  largest part) and `/tmp/wf1741-claude/`.
