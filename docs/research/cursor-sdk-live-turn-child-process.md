# The SDK in a child process that the sandbox starts

Part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Date: 2026-12-15. Ticket:
[Prototype the Cursor SDK in a child process that the sandbox starts](https://github.com/audio-dog/cogwork/issues/1705).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. "Real" means the
real Cursor service through the SDK, with a Cursor account of the maintainer and the default model of
that account.

**Question.** Does `@cursor/sdk` run in a child process that the sandbox of a Run starts, with the
steer, the cancel, a question, and Cogwork Tools across the process boundary? Which patches does the
Cursor adapter then need?

**Why the question exists.** The local runtime of the SDK has no agent process. It runs the agent
loop and its tools in the process that loads the SDK. The probe of 2026-12-09 loaded the SDK in its
own process, so the shell of the agent got the environment of the probe. In Cogwork, the engine
starts each Harness process through the sandbox of `@tanstack/ai-sandbox`, which sets the working
folder and the environment of that process. So the Cursor adapter must start a small program through
the sandbox, and that program loads the SDK. Then each call of the live turn crosses a process
boundary. That shape did not run before this ticket.

**Answer.** Yes. The shape works, on the unchanged `LiveTurn` contract, with no new patch.

- 47 real runs ended. In 46, the case passed. In 1, the SDK refused the call of a Tool, and that is a
  result (case 12). Each of the five cases of the ticket passed on three sets of packages and on two
  SDK versions, 1.5.5 and 1.6.0.
- **The steer, the cancel and the question cross the boundary.** The numbers are the same as in one
  process: the steer answered `complete_delivered` after 161 to 240 ms, and a turn ended 25 to 47 ms
  after the cancel.
- **The sandbox sets the working folder and the environment of the child.** The child had 9
  environment variables, and the process of the probe had 70 or more. The shell of the agent starts
  in the folder of the sandbox.
- **The shell of the agent has more variables than the child.** The SDK starts the shell of the
  person, and that shell reads `~/.zshrc`. See
  [the environment](./cursor-sdk-live-turn-child-process-environment.md).
- **The API key is an option.** It goes to the child in one line on stdin. It was not in the
  environment of the child, not on its command line, not in the environment of the shell of the
  agent, and not in a file.
- **A Cogwork Tool works on the two routes**, as a custom tool and as an MCP server. With the sandbox
  of the SDK on, the SDK refuses each call to an MCP server, and a custom tool runs. See
  [a Cogwork Tool](./cursor-sdk-live-turn-child-process-tools.md).
- **A kill of the child does not stop the command of the agent.** The SDK starts that command in its
  own process group. `run.cancel()`, the end of stdin, and SIGTERM stop it. The end of the process
  that started the child stops it also. See
  [the end of the child](./cursor-sdk-live-turn-child-process-end.md).
- **Patches.** The adapter needs the `@tanstack/ai` and `@tanstack/ai-harness` patches for a live
  turn only. It needs no patch to `@tanstack/ai-sandbox` and no patch to `@cursor/sdk`. The claim "the
  `onStdin` option has no user after the three moves" is **confirmed**. See
  [the patches](./cursor-sdk-live-turn-child-process-adapter.md).

## Parts

- [What ran](./cursor-sdk-live-turn-child-process-proof.md): the three files, the lines between the
  adapter and the program, the cases, the sets of packages, and where the probe is.
- [The environment and the API key](./cursor-sdk-live-turn-child-process-environment.md): the working
  folder and the environment of the child and of the shell of the agent, and where the key is.
- [A Cogwork Tool](./cursor-sdk-live-turn-child-process-tools.md): the custom tool route and the MCP
  server route, and what the sandbox of the SDK does to each.
- [The end of the child](./cursor-sdk-live-turn-child-process-end.md): which stop reaches the command
  of the agent.
- [The patches and the adapter](./cursor-sdk-live-turn-child-process-adapter.md): which patches the
  adapter needs, what the adapter of Cogwork needs, and what is not verified.
