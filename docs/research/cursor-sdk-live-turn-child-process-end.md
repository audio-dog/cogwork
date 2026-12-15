# The end of the child process

Part of [the SDK in a child process that the sandbox starts](./cursor-sdk-live-turn-child-process.md),
which is a part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The case numbers
are those of [what ran](./cursor-sdk-live-turn-child-process-proof.md).

## How the child ends, and the command of the agent

The SDK starts the shell of the agent in its own process group [R]. In each run, the group of
`/bin/zsh` and of its `sleep` was the process id of `/bin/zsh`, and not the group of the child. The
sandbox stops a process with a signal to the group of the process that it started
[S, `killTree` in `@tanstack/ai-sandbox-local-process`]. So that signal does not reach the command of
the agent.

| How the child ends                                                | The turn       | The command of the agent                     |
| ----------------------------------------------------------------- | -------------- | -------------------------------------------- |
| `cancel`, then the child stays (case 2)                           | Ends in 28 ms. | Stopped.                                     |
| `close` at the end of a session, with no run                      | No turn.       | No command. No child was alive after a case. |
| The end of stdin (case 11)                                        | Ends in 32 ms. | Stopped: the program calls `run.cancel()`.   |
| SIGTERM to the group, the default of `kill()` of the sandbox (10) | Ends in 36 ms. | Stopped: the program calls `run.cancel()`.   |
| The end of the process that holds the stdin of the child (13)     | No report.     | Stopped: the child sees the end of stdin.    |
| SIGKILL to the group, `kill("SIGKILL")` of the sandbox (9)        | Ends in 13 ms. | **Continues.** It wrote its file at its end. |
| SIGKILL to the one process, as a crash is (8)                     | Ends in 9 ms.  | **Continues.** It wrote its file at its end. |

- **The adapter must stop a run before it stops the child.** The order is `cancel`, then `close` or
  the end of stdin, then SIGTERM, and SIGKILL last. After a SIGKILL, a command of the agent that does
  not end stays as a process with no owner.
- **The end of the process that started the child stops the command** [R, case 13]. A SIGKILL of
  the driver closed the stdin of the child. The child ended less than 0.2 s later, and the shell of
  the agent and its command ended with it. So a crash of the engine does not leave a command of the
  agent. A crash of the child does.
- **The turn ends in each case.** The adapter gives a `RUN_ERROR` when the stdout of the child ends
  before `runDone`.
- **t3code puts the worker in a scope of the operating system** and stops the scope
  [S, `agentScope.wrap` and `agentScope.stop` in `CursorAgentSdkProcessRunner.ts`]. How that scope
  works on macOS was not read. A crash of the child is the case that it serves.
- This is a result for
  [Grill: the owner of a Harness process that lives longer than one turn](https://github.com/audio-dog/cogwork/issues/1698):
  the owner of the Cursor child must stop it with a request, and it must know that a kill leaves the
  command.
