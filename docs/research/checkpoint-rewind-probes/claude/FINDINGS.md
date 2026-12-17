# Claude Code: the turn diff, the rewind of the conversation, and `thread-move`

PROTOTYPE results for
[Prototype the checkpoint and the rewind](https://github.com/audio-dog/cogwork/issues/1741), cases
6, 12 and 17 on Claude Code. The rules are in [`../README.md`](../README.md).

- The CLI: `claude` 2.1.351 (Claude Code), with the Host login of this machine.
- The SDK: `@anthropic-ai/claude-agent-sdk` 0.3.347.
- The packages: `@tanstack/ai` 1.12.0, `@tanstack/ai-harness` 0.8.0, `@tanstack/ai-claude-code`
  1.2.0, `@tanstack/ai-sandbox` 1.7.2, from the packages of this repository.
- The model: Haiku (`haiku`). The Permission mode: Full access (`bypassPermissions`).

## Terms

- A **Harness** is an external coding-agent CLI. Here it is Claude Code.
- A **thread** is the durable conversation in Cogwork. A **Session** is the conversation of one
  Harness in a thread.
- The **native conversation** is the copy of the conversation that the Harness keeps. For Claude
  Code it is the **session file**: `~/.claude/projects/<folder name>/<session id>.jsonl`.
- A **chain entry** is a line of the session file that has a `uuid` and a `parentUuid`. The chain
  entries of a conversation make a chain from the last entry back to the first prompt.
- A **checkpoint** is a commit on a hidden ref that Cogwork takes with Git. The **turn diff** is
  the difference of two checkpoints.
- A **rewind** takes the conversation back to a sent message. The **rewind point** is the uuid of
  the last chain entry that stays.
- The **turn cursor** is what the adapter records for each turn: the session id, the uuid of the
  prompt, and the uuid of the last chain entry that the stream showed.
- The **live process** is the Harness process of a thread that lives across turns.
- A **plain resume** is a process that starts with `resume` and with no `resumeSessionAt`.

## Labels

**[R]** ran (the log file is in `out/`), **[S]** read in source (file and line), **[D]** read in
docs (the comments of the SDK types), **[I]** inference. "no session" means that the driver used
the SDK with no `@tanstack/ai-harness` session.

`sdk.d.ts` is `node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts` of this folder.
`ClaudeAdapterV2.ts` is `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`.

## How to run

```sh
cd docs/research/checkpoint-rewind-probes/claude
npm install --ignore-scripts
../../../../node_modules/.bin/node real-claude.mjs turn-diff      > out/case-6-turn-diff.log
../../../../node_modules/.bin/node real-claude.mjs rewind         > out/case-12-rewind.log
../../../../node_modules/.bin/node real-claude.mjs rewind-points  > out/case-12-rewind-points.log
../../../../node_modules/.bin/node real-claude.mjs resume-folder  > out/case-17-resume-folder.log
../../../../node_modules/.bin/node real-claude.mjs thread-move    > out/case-17-thread-move.log
```

`thread-move` has variants: `END=interrupt`, `CONTINUE=env`, `CONTINUE=none`, `TOOL_SEARCH=on`.
Each run makes a new Git repository in `/tmp/wf1741/claude/<case>-<time>/`. `RUN_ROOT` changes
the first part of that path: the logs of three variants show `v-interrupt/`, `v-env/` and
`v-none/`. `TURN_LIMIT_MS` is the limit of the turn of `thread-move` (default: 90 s). The log of
`CONTINUE=none` shows a limit of 30 s.

## Results

| Case                                              | Result | Label                                                                         |
| ------------------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| 6. The turn diff (GC-43)                          | passed | [R] `case-6-turn-diff.log`, 20 of 20 checks, one session                      |
| 12. The rewind of the conversation (GC-52)        | passed | [R] `case-12-rewind.log`, 28 of 28 checks, one session                        |
| 12. The other rewind points                       | passed | [R] `case-12-rewind-points.log`, 23 of 23 checks, no session                  |
| 17. `resume` in a different folder                | passed | [R] `case-17-resume-folder.log`, 7 of 7 checks, no session                    |
| 17. `thread_move` in the middle of a turn (GC-21) | passed | [R] `case-17-thread-move.log`, 16 of 16 checks, one session                   |
| 17. Variant: the process ends with `interrupt()`  | passed | [R] `case-17-thread-move-interrupt.log`, 16 of 16 checks                      |
| 17. Variant: no message, an environment variable  | passed | [R] `case-17-thread-move-env.log`, 16 of 16 checks                            |
| 17. Variant: no message, no environment variable  | passed | [R] `case-17-thread-move-none.log`, 14 of 14 checks: no turn starts           |
| 17. Variant: the Tool is behind `ToolSearch`      | passed | [R] `case-17-thread-move-deferred-tool.log`, 15 of 15 checks, an older driver |

One check of `case-12-rewind-points.log` passes on a hazard, not on a good result. See "A point in
the middle of a turn".

## Case 6: the turn diff

The driver took checkpoint 0, ran turn 1, took checkpoint 1, ran turn 2, and took checkpoint 2.
It used `capture`, `diff` and `diffText` of `../git/checkpoint-promise.ts`.

- **The tool calls that the stream showed in turn 1:** `Edit` (`app.txt`, `beta` to
  `BETA-EDITED`), `Bash` (`printf 'x\ny\n' >> notes.txt`), `Bash`
  (`printf 'made by shell\n' > created.txt`) [R]. The stream showed no `Read` call.
- **The turn diff of turn 1** has the three files, with the correct counts: `app.txt` +1 −1 (the
  edit tool), `notes.txt` +2 −0 (the shell command), `created.txt` +1 −0 (a new file of the shell
  command, which Git does not track). `imported` is empty [R].
- `diffText` gave the patch of the three files. `diffText` with `paths: ["notes.txt"]` gave only
  that file [R].
- **The turn diff of turn 2 is empty:** `{ files: [], imported: [] }`. Turn 2 had no tool call.
  Checkpoint 1 and checkpoint 2 have the same tree [R].
- The captures did not move `HEAD`, and they staged nothing. `git status --porcelain` showed
  ` M app.txt`, ` M notes.txt`, `?? created.txt` [R].
- A capture took 240 ms to 483 ms in this repository of three files [R]. This is not a
  measurement for a large Repository.
- Claude Code wrote no file of its own in the Repository in the two turns [R].
- The Git module had no defect in these runs.

## What an adapter needs

### The seam for the rewind point

1. **The adapter reports the turn cursor of each turn:** the session id and the uuid of the last
   chain entry that the stream showed (`assistant` or `user` frame). Cogwork stores it with the
   turn. An event in the stream of the turn is sufficient [R].
2. **The rewind point is a launch input of the process (PO-22), not a call on a live Session.**
   The adapter cannot change it in a live process, so the rule of PO-23 applies: a new process
   resumes the Session. The seam is one call beside the session, `rewind(thread, rewind point)`,
   which ends the live process and keeps the rewind point for the next process [R].
3. **The rewind point stays until a turn wrote in a process that started with it.** It must
   survive a stop of the daemon, because the CLI does not store it [R]. After that turn, a plain
   resume is correct [R].
4. **The rewind point is never an `assistant` entry with a `tool_use`** [R].
5. **A rewind to the first message is a new Session:** a process with no `resume` [R].
6. **A failure is final.** The process fails with `No message found with message.uuid of` and
   exit code 1, and it does not run the prompt [R]. The adapter maps that text to an error for the
   person. A second try with the same uuid did not run; the same error is probable [I].
7. **The published adapter cannot do this.** For a resume, `@tanstack/ai-claude-code` 1.2.0 has
   the options `sessionId` and `forkSession` only, and it passes only `--resume`: its code does
   not read `forkSession`
   [S, `src/provider-options.ts` 7–36, `src/adapters/text.ts` 346]. Cogwork gives it the resume
   handle only [S, `packages/claude-code/src/harness.ts` 395]. The adapter needs one more option
   that becomes `--resume-session-at=<uuid>`.
8. **The session of the package** needs `session.revert` for its own transcript. That call and the
   seam of the adapter are two calls of the layer above [R].

### The handling of the process for a move

1. **The sequence:** make the worktree folder, end the process, start a process with `cwd` = the
   new folder and `resume` of the same session id, then give the agent a message [R]. The adapter
   does not touch the session file [R].
2. **The turn.** The probe adapter kept the turn of the session open: it dropped the frames of
   the old process from the start of the move, and it gave the frames of the new process to the
   same turn [R]. The other way is that the turn ends and a new turn continues (t3code [S]).
3. **The tool call has no normal result when the process ends during the call.** The CLI writes an
   error result. With SIGTERM the text says that the tool may have run [R].
4. **The handler must accept a second call.** The error text tells the agent to check before it
   runs the tool again. In the runs the agent did not call it again [R]. A second call that makes a
   second worktree folder is a defect [I].
5. **The agent needs a message or the environment variable to continue** [R].
6. **The tool bridge must live across the two processes.** The probe adapter keeps one bridge for
   the thread and gives its address to each process [R]. The new process called no Tool of the
   bridge in these runs, so a call on the bridge after the move did not run.
7. **A Tool that the agent must call first is not behind `ToolSearch`** [R].

## What the runs say about the decisions

- **GC-43:** no contradiction. The turn diff of two checkpoints has the changes of the edit tool
  and of the shell commands, with a file that Git does not track [R].
- **GC-52:** the decision is correct for Claude, with these conditions.
  - "The call of the Harness" is not a call on a live Session. It is an option at the start of a
    process. A rewind ends the live process [R] [S].
  - "A rewind changes the conversation first, then the files": at the rewind, the adapter only
    ends the process and stores the rewind point. The native conversation changes when the next
    turn runs. Until then, a plain resume sees the removed turns [R].
  - A rewind to the first message cannot use `resumeSessionAt`. It is a new Session, with no
    handoff, because nothing stays [R].
  - The removed turns stay in the session file [R]. If the removed text must go from the disk of
    the person, `forkSession` gives a file without it, with a new session id [R]. The first
    session file does not change, so it still holds that text [R]. Its removal did not run.
  - "Declared is not reachable" is true today: the adapter that Cogwork uses has no option for the
    rewind point [S].
- **GC-21:** no contradiction. The process ended, the next process started in the new folder, and
  it resumed the Session with the same session id [R]. The changes that are not committed are not
  in the new folder [R]. GC-21 does not say that the agent needs a message to continue [R].
- **GC-A5:** the gap is closed. The tool call gets an error result from the CLI, the agent does
  not continue by itself, and a message or `CLAUDE_CODE_RESUME_INTERRUPTED_TURN=1` makes it
  continue [R]. t3code ends the turn and starts the next turn with a `continuationPrompt` [S].

## Not verified

- **A rewind while a turn runs, and while background work runs.** The probe adapter refuses a
  rewind while a turn reads the process; that refusal did not run against the CLI.
- **A turn that the person stopped as the turn that stays.** The run did not read which uuid the
  stream gives for the interruption entries.
- **A rewind across a compaction** of the conversation, and the uuids of the frames of a Subagent.
- **The rewind point across a stop of the daemon.** The need is a fact [R]; the storage did not
  run.
- **Why a later plain resume has the tool result again** after a rewind to a `tool_use` entry. The
  behaviour ran [R]; the cause is an inference.
- **The growth of the session file** after many rewinds, and a removal of the dead branches.
- **`thread_move` with a normal tool result,** where the process ends after the result (the flow of
  t3code). **`thread_move` while background work runs,** and with SIGKILL.
- **A resume that fails because of the folder,** and its repair. It did not occur on CLI 2.1.351.
- **A second try after `No message found with message.uuid of`.** Each failure ran one time.
- **A Tool call on the tool bridge from the new process** after a move, and a second call of
  `thread_move`. The handler has code for a second call; it did not run.
- **`TOOL_SEARCH=on` with the last driver.** The log of that variant is from an older driver.
- **The name of the folder of the session file** for a working folder with a character that is
  not a letter, a digit, `/` or `-`.
- **The removal of the first session file** after a rewind with `forkSession`.
- **The variants of `rewind-points` on a session file that is not a copy.** Each variant ran on a
  copy of the session file of the three turns, with a new session id.
- **A different model.** Each run used Haiku.
- **A test home.** The runs used `~/.claude` of the person with the setting source `user`, as the
  probes of #1718 did. So the instructions and the Stop hook of the person are in each session.
  The probe wrote only copies of its own test session files there, in
  `~/.claude/projects/-private-tmp-wf1741-claude-*`. A run with `CLAUDE_CONFIG_DIR` was not tried.
- **The time of a capture in a large Repository.**
- **Cases 15 and 16** (`session.revert` with the `snapshots()` plugin) are in `../session/`.

## The parts of this document

- [Claude Code: case 12, the rewind of the conversation](FINDINGS-case-12.md)
- [Claude Code: case 17, `thread-move` in the middle of a turn](FINDINGS-case-17.md)
