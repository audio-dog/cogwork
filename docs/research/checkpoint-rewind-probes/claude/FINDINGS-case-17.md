# Claude Code: case 17, `thread-move` in the middle of a turn

A part of [Claude Code: the turn diff, the rewind of the conversation, and `thread-move`](FINDINGS.md).

## Case 17: `thread-move` in the middle of a turn

The thread worked in `<run>/project`. The session had one Tool, `thread_move`, on the tool bridge
of the session (an MCP server over HTTP in the driver). The prompt was "Call thread_move, then
create the file MOVED.txt with the text ok in your working folder, then say DONE." The handler ran
`git worktree add -b cogwork/moved <run>/worktree HEAD`. Then the move seam of the probe adapter
ended the process, started a process with `cwd` = the worktree folder and `resume` of the same
session, and sent one message.

**Result:** `MOVED.txt` is in the worktree folder with the text `ok`. It is not in the project
folder. The turn of the session ended with `DONE`. `thread_move` ran one time. The session ran one
turn across the two processes [R, `case-17-thread-move.log`].

### `resume` when the working folder is a different folder

- **`resume` works.** It worked in a worktree folder of the same Repository, in a folder that is
  not in a Repository, and in a different Repository. The session id stayed the same
  [R, `case-17-resume-folder.log`, no session] [R, `case-17-thread-move.log`].
- **The session file does not move.** Claude Code names the folder of the session file from the
  first working folder. In these runs each `/` of the path became `-`. After the resumes there was
  one session file, in that first folder. Each new entry has the working folder of its process in
  its `cwd` field [R, `case-17-resume-folder.log`]. The paths of the runs had only letters,
  digits, `/` and `-`. That each other character becomes `-` is the rule of the probe code, and it
  did not run [I].
- **The adapter does nothing more.** It does not copy or move the session file, and it sets no
  more option. A resume that fails because of the folder did not occur, so the repair of such a
  failure did not run.
- t3code uses the same fact for a fork: "A moved project still has its transcript under the
  original cwd. Let the SDK find the session by ID within this Claude home"
  [S, `ClaudeAdapterV2.ts` 17157–17158].

### What the conversation holds for the `thread_move` tool call

The tool call got no result from the handler, because the process ended during the call.

- **The process ends with SIGTERM:** before it exits (exit code 143, 29 ms to 483 ms in the four
  runs with SIGTERM), the CLI writes a `tool_result` entry with `is_error: true` and this text:
  `MCP server "tanstack" connection closed before the tool call was answered. The tool may have
  run: check whether it did before running it again.` [R, `case-17-thread-move.log`, and the
  logs of the variants `env`, `none` and `deferred-tool`].
- **The process ends with `interrupt()`, then the end of the input** (exit code 1, 689 ms): the
  CLI writes a `tool_result` entry with `is_error: true` and the text "The user doesn't want to
  proceed with this tool use. … STOP what you are doing and wait for the user to tell you how to
  proceed. Correction to the text above: this call was stopped while running, not refused before
  it ran.", and a user entry `[Request interrupted by user for tool use]`
  [R, `case-17-thread-move-interrupt.log`]. This text is worse for a move than the text of SIGTERM.
- **The agent has that text.** In the next turn it gave the text of the error as the result of its
  `thread_move` call [R, the two logs].
- **When the new process gets a message,** it first writes an `assistant` entry
  `No response requested.`, and then the user entry of the message [R].
- **In the stream of the session,** the probe adapter gave the `TOOL_CALL_RESULT` of `thread_move`
  itself (`{"status":"moved", …}`). With no such frame, `translateSdkStream` gives
  `{"status":"interrupted"}` at the end of the run [S, `@tanstack/ai-claude-code`
  `src/stream/translate.ts` 186–197, 443].

### How the agent continues

- **With nothing, the agent does not continue.** The new process started no turn. The turn of the
  session did not end in 30 s, and the driver ended the process
  [R, `case-17-thread-move-none.log`].
- **With a message, the agent continues.** This text worked: "[Cogwork] thread_move is complete.
  The thread moved to the new worktree folder `<path>`. That folder is your working folder now. Do
  not call thread_move again. Continue the task from the step after thread_move." The agent wrote
  `MOVED.txt` with `Write` and said `DONE`. It did not call `thread_move` again
  [R, `case-17-thread-move.log`, `case-17-thread-move-interrupt.log`].
- **With no message and `CLAUDE_CODE_RESUME_INTERRUPTED_TURN=1` in the environment of the new
  process, the agent continues.** The CLI wrote the user entry "Continue from where you left off."
  itself, and it ran the turn. The agent first ran one shell command to see if the move was done
  ("The `thread_move` call errored with a closed connection, so it may have run"). Then it made the
  file and said `DONE`. It did not call `thread_move` again [R, `case-17-thread-move-env.log`].
  t3code sets this variable at a resume, but not when the conversation ends on a request that
  failed [S, `ClaudeAdapterV2.ts` 1897–1903].
- **t3code does it differently** [S, `.repos/t3code/apps/server/src/mcp/WorktreeMcpService.ts`
  381–389, 470–471]. Its tool returns a normal result ("the current turn ends shortly after this
  call"). The turn ends. A `continuationPrompt`, which the agent gave as an input of the tool,
  starts the next turn in the worktree folder. That flow did not run here.

### The new working folder

**The agent knows its new working folder.** The first API request of the new process has a system
message "Environment update: Primary working directory: `<worktree>`". The agent wrote the file
with the absolute path of the worktree folder, and it named that folder when the driver asked
[R, `case-17-thread-move.log`].

### The changes that are not committed

Before the turn, the project folder had one changed line in `app.txt` and one file that Git does
not track. After the move, the worktree folder has none of them, and the project folder has the
two [R, `case-17-thread-move.log`].

### The Tool behind `ToolSearch`

By default the CLI hides an MCP tool behind its `ToolSearch` tool. In that run, Haiku called
`ToolSearch` and `Bash` in one step, and the `Bash` call made `MOVED.txt` in the project folder
before the move. After the move the agent made the file in the worktree folder and removed the
first one [R, `case-17-thread-move-deferred-tool.log`]. The other runs set
`ENABLE_TOOL_SEARCH=false`, and the agent called `thread_move` first. The list of the API request
in that older log does not show the messages that have no blob.
