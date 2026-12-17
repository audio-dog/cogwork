# Codex: what an adapter needs, and what the runs say about the decisions

A part of [Codex: the turn diff, the rewind of the conversation, and `thread-move`](FINDINGS.md).

## What an adapter needs

### For the rewind

1. **A connection to `codex app-server`.** `thread/revert` is a method of the app-server. The
   adapter that Cogwork uses today, `@tanstack/ai-codex` 1.3.0, starts `codex exec
   --experimental-json` for each turn, with `resume <id>` [S, `@tanstack/ai-codex`
   `src/adapters/text.ts` 232–244, 315–316]. It has no app-server connection, so it cannot make
   the call.
2. **The id of the Codex turn of each turn.** The adapter reports it with the turn (it is in the
   response of `turn/start`), and Cogwork stores it. The rewind gives the id of the first turn
   that goes as `beforeTurnId` [R].
3. **A loaded Codex thread.** In a process that did not load the thread, the adapter calls
   `thread/resume` first [R].
4. **No new process, and no stored rewind point.** Codex stores the rewind when the call returns,
   also when no turn runs after it. A later plain `thread/resume` sees the rewound conversation
   [R]. This is different from Claude Code (see `../claude/FINDINGS.md`).
5. **Cogwork refuses a rewind while a turn runs.** Codex does not: it stops the turn and removes
   the turns [R].
6. **A check of the history mode before the call.** `thread.historyMode` is in the response of
   `thread/start` and `thread/resume` [R]. When it is not `paginated`, or when the thread is
   ephemeral, Codex refuses with the code −32600 and changes nothing [R]. Then Cogwork starts a new
   Session with a portable handoff [I, from GC-52].
7. **A rewind to the first message uses the same call** with the id of turn 1. The Session stays
   [R].
8. **The files stay.** Codex changes no file at the rewind. Cogwork restores the files with Git
   [R].
9. **The session of the package** needs `session.revert` for its own transcript. That call and the
   call of the adapter are two calls of the layer above [R] [S]. `session.revert` cannot hide the
   first message [S].
10. **A failure is final.** An unknown turn id gives `turn not found`, and the conversation does
    not change [R].

### For the move

1. **With a new process:** make the worktree folder, end the process, start a process in the new
   folder, `thread/resume` with the same id and `cwd`, then `turn/start` with a message [R].
2. **With the same process:** make the worktree folder, `turn/interrupt`, wait for `turn/completed`,
   then `turn/start` with `cwd` and a message [R]. On Codex the new process is not necessary.
3. **A message is necessary.** The agent does not continue by itself [R].
4. **Not `thread/settings/update`** for a move in the middle of a turn [R].
5. **The adapter closes the tool call in the stream of the session.** Codex gives the call no
   normal result [R].
6. **The adapter keeps the turn of the session open** across the two Codex turns, or the layer
   above ends the turn and starts a new one. The probe adapter did the first [R]
   [S, `codex-turn-move.mjs`].
7. **The tool bridge lives across the two processes.** The probe adapter keeps one bridge for the
   thread and gives its address again in the `config` of `thread/resume`
   [S, `codex-turn-start.mjs`, `runtimeOf`] [R].
8. **The handler refuses a second call.** The handler of the probe does. No second call came in a
   run [R].
9. **The adapter does not touch the rollout file,** and it does not store the working folder for
   Codex: the Codex thread keeps it [R]. Cogwork gives `cwd` at each start in any case [I].

## What the runs say about the decisions

- **GC-43 (the turn diff is the difference of two checkpoints): confirmed.** The turn diff has the
  change of the edit tool and the change of the shell command, with the correct counts, in three
  runs [R]. The runs give one more reason for the decision: the stream of Codex showed no
  `fileChange` item for a file that a shell command changed, and none for `apply_patch` in a
  longer shell command [R].
- **GC-52 (a rewind changes the conversation first, then the files; the Session uses the call of
  the Harness): confirmed for Codex, and more exact.**
  - The call is `thread/revert` with `beforeTurnId`. It is a call on a live Session: the same
    process, the same Codex thread id, no new Session [R].
  - The conversation changes when the call returns, and a new process sees the change [R]. Thus
    "the conversation first, then the files" is one step for Codex. t3code has the same order: the
    rollback of the conversation, then the restore of the files
    [S, `.repos/t3code/apps/server/src/orchestration-v2/CheckpointRollbackService.ts` 455–465].
  - "When its adapter declares one" needs one more condition: the Codex thread must be paginated
    and not ephemeral. For a `legacy` thread or an ephemeral thread, Codex refuses the call [R].
    The fallback of the decision (a new Session with a portable handoff) is then necessary [I].
  - A rewind to the first message does not need a new Session on Codex [R]. On Claude Code it does
    (see `../claude/FINDINGS.md`).
  - The unit of the call is the Codex turn. A steer is not a rewind point of its own [R] [I].
  - The removed turns stay on disk in an older rollout file [R].
  - "Declared is not reachable" is true today: `@tanstack/ai-codex` 1.3.0 has no app-server
    connection [S].
- **GC-53 (Cogwork refuses a rewind while a turn runs): necessary, and more exact.** Codex does
  not refuse. `thread/revert` while a turn runs stops the turn, stops its command, and removes the
  turns, with a normal result [R]. Thus the refusal must be in Cogwork. The Harness is not a
  second guard.
- **GC-21 (`thread-move` ends the Harness process, and the next process starts in the new folder
  and resumes the Session): no contradiction, and more exact.**
  - The sequence of the decision works: a new process, `thread/resume` with `cwd`, the same Codex
    thread id [R].
  - The decision does not say that the agent needs a message to continue. It does [R].
  - On Codex the end of the process is not necessary. `turn/interrupt` and `turn/start` with `cwd`
    in the same process give the same result, also with `workspace-write` [R].
  - `thread/settings/update` with `cwd` in the turn is not a way: the turn that runs stays in the
    old folder [R].
  - The changes that are not committed are not in the new folder [R].
- **GC-A5 (how the agent continues was not read): the gap is closed for Codex.** The tool call
  gets the output `aborted by user after <n>s` from Codex, or no output after SIGKILL. The agent
  does not continue by itself. A message makes it continue, and it does not call the tool again
  [R].

## Not verified

- **A rewind of a Codex thread that `codex exec` made.** The adapter of Cogwork starts turns with
  `codex exec`. The runs made each thread with `thread/start` of the app-server. The source says
  that the local store makes a paginated thread by default [S]; no run read it for `codex exec`.
- **A Codex thread of an older CLI.** The run made a `legacy` thread with `historyMode: "legacy"`.
  No run used a rollout file of an older CLI.
- **`thread/revert` directly after `thread/resume`, with no turn between them.** In the run, one
  turn ran in the new process before the call.
- **A turn in a new process directly after a rewind, with no turn between them.** The read of
  `raw-revert-stored.log` used `thread/turns/list` and `thread/read`. It did not call
  `thread/resume`, and it ran no turn.
- **The first run of step 5 of case 13.** A comment in `case-13-rewind.mjs` says that, with the
  count 0, the probe adapter sent the message of turn 1 again and the agent knew fact A. The log
  of that run is not in `out/`.
- **What the model got for the `thread_move` call after SIGKILL.** The rollout file has no output
  [R]. The synthetic output `aborted` is from the source only [S].
- **`thread/reverted` after a rewind while a turn runs.** The driver read the notifications before
  it could come.
- **A rewind while background work runs,** across a compaction of the conversation, and with a
  Subagent thread. t3code stops the turns of each Subagent before the call
  [S, `CodexAdapterV2.ts` 10113–10150]; no run did.
- **A rewind to a message that was a steer.** The run read only that a steer joins a turn.
- **The growth of the rollout files** after many rewinds, and a removal of the old files.
- **`thread-move` with a normal tool result,** where the turn ends and a new turn continues (the
  flow of t3code).
- **`thread-move` while background work runs.**
- **The question of Codex for an MCP tool (`mcpServer/elicitation/request`).** No run showed it. In
  the two `workspace-write` runs the reviewer of the config of the person answered [I].
- **A test home.** The runs used `~/.codex` of the person: its config, its hooks, its model
  catalog and its `approvals_reviewer` are in each Session.
- **A different model.** Each run used `gpt-6-luna` with the effort `low`.
- **The times.** `run-all.mjs` runs three cases at a time, so the times in the logs are not
  measurements.
- **The time of a capture in a large Repository.**
- **The release source.** `.repos/codex` is at a commit of 2026-12-01, not at the tag of 0.178.0.
  A line number can be different in the release.

## What the runs left on the machine

- **Rollout files in `~/.codex/sessions/2026/12/17/`.** 45 files have the originator
  `cogwork_checkpoint_rewind_probe` in the first line, for 34 Codex threads. 6 of the 45 are
  threads of the reviewer of Codex (`subagent: guardian`). The count has the runs of the first
  agent that are not in `out/`. The working folder of each one is below
  `/private/tmp/wf1741/codex/`. No run removed or archived a Codex thread.
- **Rows in `~/.codex/state_5.sqlite`** for those Codex threads. The probe only read that file
  (`sqlite3 -readonly`) [S, `codex-probe-setup.mjs`, `currentRolloutOf`].
- **Temporary folders in `/tmp/wf1741/codex/`:** 26 run folders and `schema/` (the bindings of the
  CLI), 13 MB. Each run folder has a Git repository. The folders of case 17 also have a worktree
  folder and the branch `cogwork/moved-thread`.
- **One empty folder in `/tmp/wf1741-claude/codex/`,** from `raw-revert-stored.mjs`. That script
  made no Codex thread.
- **No process.** Each driver ends its app-server processes at its end. The process of
  `raw-revert-stored.mjs` ended with the exit code 0 [R, `raw-revert-stored.log`].
- **The logs hold the home path of the person** (in the paths of the rollout files and of the
  model catalog).
- No file of the person changed: the copy of the model catalog is in the folder of the run [R].
