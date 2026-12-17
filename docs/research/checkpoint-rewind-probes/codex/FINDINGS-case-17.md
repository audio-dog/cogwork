# Codex: case 17, `thread-move` in the middle of a turn

A part of [Codex: the turn diff, the rewind of the conversation, and `thread-move`](FINDINGS.md).

## Case 17: `thread-move` in the middle of a turn

The thread worked in `<run>/project`. The session had one Tool, `thread_move`, on the tool bridge
of the session (an MCP server over HTTP in the driver). The prompt was "Call thread_move, then
create the file MOVED.txt with the text ok in your working folder, then say DONE." The handler ran
`git worktree add -b cogwork/moved-thread <run>/worktree HEAD`. Then it moved the Codex thread.
`HOW` selects the way.

### The variants

| Log                                                | The way                                                       | Where `MOVED.txt` is   | `pwd` in the next turn |
| -------------------------------------------------- | ------------------------------------------------------------- | ---------------------- | ---------------------- |
| `case-17-thread-move.log`                          | End of the input of the process, new process, `thread/resume` | the worktree folder    | the worktree folder    |
| `case-17-thread-move-sigkill.log`                  | SIGKILL, new process, `thread/resume`                         | the worktree folder    | the worktree folder    |
| `case-17-thread-move-turn-cwd.log`                 | Same process: `turn/interrupt`, then `turn/start` with `cwd`  | the worktree folder    | the worktree folder    |
| `case-17-thread-move-settings-update.log`          | Same process, same turn: `thread/settings/update` with `cwd`  | **the project folder** | the worktree folder    |
| `case-17-thread-move-workspace-write.log`          | As the first row, with `sandbox: "workspace-write"`           | the worktree folder    | the worktree folder    |
| `case-17-thread-move-turn-cwd-workspace-write.log` | As the third row, with `sandbox: "workspace-write"`           | the worktree folder    | the worktree folder    |

Two ways work: a new process, and `turn/start` with `cwd` in the same process.
`thread/settings/update` does not move the turn that runs. All facts below are [R], with the log.

### A new process (the decision GC-21)

- **The sequence that worked:** the handler made the worktree folder. The probe adapter ended the
  app-server process. It started a new process with the worktree folder as its folder. It called
  `thread/resume` with the id of the Codex thread and `cwd` = the worktree folder. It called
  `turn/start` with one message [R, `case-17-thread-move.log`] [S, `codex-turn-move.mjs`].
- **`thread/resume` accepts a different `cwd`.** The response had `cwd` = the worktree folder and
  `thread.cwd` = the worktree folder. The id of the Codex thread was the same. The status was
  `idle` [R, `case-17-thread-move.log`, the `MOVE` line]. `cwd` of `thread/resume` is not
  experimental [D, the bindings of the CLI, `v2/ThreadResumeParams.ts`].
- **The agent works in the new folder.** Its shell command had `cwd` = the worktree folder.
  `MOVED.txt` is in the worktree folder with the text `ok`. It is not in the project folder. In
  the next turn, `pwd` gave the worktree folder [R, `case-17-thread-move.log`].
- **The process ended 369 ms after the end of its input** [R, `case-17-thread-move.log`]. With
  SIGKILL it ended after 58 ms [R, `case-17-thread-move-sigkill.log`].
- **The rollout file does not move.** The Codex thread kept one rollout file. Its `turn_context`
  lines have the project folder and then the worktree folder [R, the two logs].
- **Codex stores the new working folder.** A later process called `thread/resume` with no `cwd`.
  The response had the worktree folder [R, each log of case 17, the `OBSERVED thread/resume` line].

### What the conversation holds for the `thread_move` tool call

The tool call got no result from the handler, because the process ended during the call.

- **The process ends at the end of its input:** before it exits, Codex writes an output for the
  call, `aborted by user after 0.8s`, and an event `turn_aborted` with the reason `interrupted`
  [R, `case-17-thread-move.log`, the `ROLLOUT` lines]. That text is in the source
  [S, `.repos/codex/codex-rs/core/src/tools/parallel.rs` 539].
- **The process ends with SIGKILL:** the rollout file has the call, no output for the call, and no
  `turn_aborted` event [R, `case-17-thread-move-sigkill.log`]. `thread/resume` worked, and the
  agent continued [R]. Codex gives a call with no output the output `aborted` when it makes the
  history for the model [S, `.repos/codex/codex-rs/core/src/context_manager/normalize.rs` 63–80].
  The run did not read what the model got.
- **In the two ways, `thread/turns/list` gives the first Codex turn the status `interrupted`.** The
  turn has no `mcpToolCall` item [R, the two logs, the `CODEX TURNS` lines].
- **In the stream of the session,** the probe adapter gave the result of `thread_move` itself:
  `The thread moved to <folder>.` The transcript of the session has that text as the result of
  the tool call [R, the `SESSION transcript` line] [S, `codex-turn-move.mjs`, `closeOpenItems`].
- **The session ran one turn across two Codex turns:** one `RUN_STARTED` and one `RUN_FINISHED`
  [R, `case-17-thread-move.log`].

### How the agent continues

- **With nothing, the agent does not continue.** After `thread/resume`, the probe adapter waited
  6 s. No Codex turn started (`turnWithNoMessage: null`) [R, each log of case 17 with a `MOVE`
  line] [S, `case-17-thread-move.mjs`, `WAIT_MS`].
- **With a message, the agent continues.** This text worked in each run: "The thread_move call
  completed: this thread moved, and your working folder is now the new worktree folder. Do not
  call thread_move again. Continue the task from where you stopped." The agent made `MOVED.txt`
  and said `DONE` [R, the five logs with a `MOVE` line].
- **The agent called `thread_move` one time** in each run [R, the six logs].
- t3code does it differently: its tool takes a `continuationPrompt` from the agent, and that text
  starts the next turn in the worktree folder
  [S, `.repos/t3code/apps/server/src/mcp/WorktreeMcpService.ts` 381–389]. That flow did not run.

### No new process: `turn/start` with `cwd`

- **The sequence that worked:** `turn/interrupt` for the turn that runs, wait for `turn/completed`
  with the status `interrupted`, then `turn/start` with `cwd` = the worktree folder and the
  message. The process id was the same [R, `case-17-thread-move-turn-cwd.log`].
- The result is the same as with a new process: `MOVED.txt` in the worktree folder, `pwd` in the
  next turn, and the worktree folder at a later `thread/resume` with no `cwd`
  [R, `case-17-thread-move-turn-cwd.log`].
- The rollout file has the output `aborted by user after 0.2s` for the call, and the
  `turn_aborted` event [R, `case-17-thread-move-turn-cwd.log`].
- `cwd` of `turn/start` is not experimental. Its docs say: "Override the working directory for
  this turn and subsequent turns" [D, the bindings of the CLI, `v2/TurnStartParams.ts`]
  [S, `v2/turn.rs` 242–244].
- **With nothing, the agent does not continue** in this way also [R].

### No new process, no interrupt: `thread/settings/update`

- The handler called `thread/settings/update` with `cwd` in the turn. The response was `{}`. The
  tool returned a normal result, and the turn continued
  [R, `case-17-thread-move-settings-update.log`].
- **The turn that runs did not move.** The next shell command of that turn had `cwd` = the project
  folder. `MOVED.txt` is in the project folder, and not in the worktree folder [R].
- **The next turn moved.** `pwd` gave the worktree folder [R].
- The docs of the parameter say the same: "Override the working directory for subsequent turns"
  [S, `v2/thread.rs` 255–257]. The method is experimental [S, `common.rs` 742–743].

### The sandbox of Codex

The two `workspace-write` runs set `sandbox_workspace_write.exclude_slash_tmp` and
`exclude_tmpdir_env_var`, so that a command can write only in the working folder.

- **The folder that a command can write moves with the working folder.** After the move, the write
  of `MOVED.txt` in the worktree folder worked. A write in the folder above failed with
  `operation not permitted`. A write in the project folder (the old working folder) failed with
  `operation not permitted`. This is true for a new process and for `turn/start` with `cwd`
  [R, `case-17-thread-move-workspace-write.log`,
  `case-17-thread-move-turn-cwd-workspace-write.log`].
- These two runs used a granular approval policy that lets Codex ask for an MCP tool
  [R, the first line of each log]. The log has no `ELICITATION` line: the probe adapter got no
  question. Each of the two runs left one more rollout file. Its first line has the source
  `subagent: guardian` and the id of a different Codex thread [R, the `ROLLOUT` lines; the first
  line of the file on disk]. The config of the person has `approvals_reviewer = "auto_review"`
  [S, `~/.codex/config.toml` line 1]. Thus the reviewer of Codex answered the question [I].

### The changes that are not committed

Before the turn, the project folder had one changed line in `alpha.txt` and one file that Git does
not track. After the move, the worktree folder has none of them, and the project folder has the
two [R, each log of case 17].
