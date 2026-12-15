# What ran in the child process

Part of [the SDK in a child process that the sandbox starts](./cursor-sdk-live-turn-child-process.md),
which is a part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The shape that ran

Three files, in the folder of the earlier probe.

- **`cursor-sdk-child.mjs`** is the program that the sandbox starts. It loads `@cursor/sdk`, makes
  one SDK agent, and runs each turn as `agent.send`. It is 247 lines.
- **`cursor-child-adapter.mjs`** is a TanStack text adapter. It gets the sandbox with `getSandbox` and
  starts the program with `sandbox.process.spawn`. It reads the live turn with `getLiveTurn`. It has
  no import of a TanStack AI package: the driver gives each one, so the same file runs on each set of
  packages.
- **`real-cursor-child.mjs`** is the driver. It stands for the engine: it reads the credential, and it
  opens one `@tanstack/ai-harness` session for each case. The sandbox is
  `localProcessSandbox({ dir, passEnv: ["USER"] })`. The engine uses the same provider, with its own
  list for `passEnv` [S, `packages/engine/src/external-harness-runtime-local-process.ts`].

**The lines.** The adapter and the program exchange JSON-RPC 2.0 messages, one JSON object on each
line: stdin to the program, stdout from the program. `codex app-server` and MCP use the same format on
stdio, so the borrow is a **standard** (**Record the strength of a borrow**). t3code uses its own
frames for the same job [S, `CursorAgentSdkWorkerProtocol.ts`]. JSON-RPC gives a request in each
direction, and the question needs that: the program asks, and the adapter answers.

| Direction          | Message               | What it does                                                                                   |
| ------------------ | --------------------- | ---------------------------------------------------------------------------------------------- |
| Adapter to program | `open` (request)      | Loads the SDK. `Agent.create`, or `Agent.resume` with an agent id. Carries the API key.        |
| Adapter to program | `send` (request)      | `agent.send(prompt)`. The response has the id of the SDK run.                                  |
| Adapter to program | `steer` (request)     | `run.steer(text)`. The response has the outcome.                                               |
| Adapter to program | `cancel` (request)    | `run.cancel()`.                                                                                |
| Adapter to program | `close` (request)     | Closes the SDK agent. The program ends.                                                        |
| Program to adapter | `delta` (notice)      | One update of the SDK run: text, a tool call, a user message.                                  |
| Program to adapter | `runDone` (notice)    | The result of `run.wait()`.                                                                    |
| Program to adapter | `tool/call` (request) | A custom tool of the SDK was called. The response is the result that the tool gives the agent. |

Three rules of the program that the build must keep:

- **stdout carries the lines only.** The program sends each other write of the process to stderr, as
  the worker of t3code does. In 7 short runs the adapter got 67 to 109 lines, and 1,170 lines in the
  long run of case 12. Each line was JSON, and the stderr had no text [R].
- **A request does not wait for the one before it.** A steer and a cancel arrive while `send` and a
  tool wait.
- **The program stops the run before it ends.** See
  [the end of the child](./cursor-sdk-live-turn-child-process-end.md).

## The cases

Each case is one process: `node real-cursor-child.mjs <case>`. The table has the runs of 2026-12-15
[R, real]: `@cursor/sdk` 1.5.5, Node.js 22.23.1, macOS 26.5.2 on arm64, and the published packages
with only the `@tanstack/ai` and `@tanstack/ai-harness` patches (`@tanstack/ai` 1.12.0,
`@tanstack/ai-harness` 0.8.0, `@tanstack/ai-sandbox` 1.7.2, `@tanstack/ai-sandbox-local-process`
1.0.1, `@tanstack/ai-persistence` 1.2.0). In each case the agent first ran a shell command that wrote
its working folder and its environment to two files.

| Case                                          | Result                                                                                                                                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Steer during a command (`sleep 12`)        | Reply `BRAVO`. The steer joined the turn: 1 SDK run, 1 model call. `steer` answered `complete_delivered` after 170 ms. The tool call ended 0.2 s later as `status: success`, `exitCode: 0`. The command wrote no file. |
| 2. Cancel during a command                    | The turn rejected with `Cancelled.` after 28 ms. `cancel` answered `cancelled` after 21 ms, and the SDK run ended after 26 ms. The command wrote no file. The child stayed alive, and no kill was necessary.           |
| 3. Question through the custom tool           | Wait `Which colour do you prefer?`, with a schema of the options `red` and `blue`. During 6 s: the turn is open, the SDK run did not end. Answer `blue`, reply `BLUE`. 1 SDK run, 1 model call.                        |
| 4. A second turn, the same child              | Turn 1: "remember the word PELICAN", reply `OK`. Turn 2: reply `PELICAN`. 1 child, 1 SDK agent, 2 SDK runs.                                                                                                            |
| 5. A second turn, a new child                 | The first child ended after turn 1. A new child called `Agent.resume` with the agent id and the same store folder. Reply `PELICAN`. `open` took 1.4 s.                                                                 |
| 6. A Cogwork Tool as a custom tool            | The agent called `secret_word`. The tool ran one time, in the process of the driver. Reply `PELICAN`. The tool call has the type `mcp`, with `providerIdentifier: "custom-user-tools"`.                                |
| 7. A Cogwork Tool through the tool bridge     | The SDK got one `mcpServers` entry: the URL of the bridge and a bearer token in `headers`. The tool ran one time, in the process of the driver. Reply `PELICAN`. The tool call has `providerIdentifier: "tanstack"`.   |
| 8. The child ends: SIGKILL of the process     | The turn rejected after 9 ms: `The child process ended before the run ended.` The shell of the agent and its `sleep` stayed alive, and the command wrote its file.                                                     |
| 9. The child ends: SIGKILL of its group       | The same as case 8. The turn rejected after 13 ms. The command wrote its file.                                                                                                                                         |
| 10. The child ends: SIGTERM of its group      | The program caught the signal and called `run.cancel()`. The turn rejected after 36 ms. No process stayed, and the command wrote no file.                                                                              |
| 11. The child ends: the end of stdin          | The program called `run.cancel()`. The turn rejected after 32 ms. No process stayed, and the command wrote no file.                                                                                                    |
| 12. A Cogwork Tool, the sandbox of the SDK on | As a custom tool: the tool ran, reply `PELICAN`. Through the tool bridge: the SDK refused each of 4 calls, and the tool did not run. See [a Cogwork Tool](./cursor-sdk-live-turn-child-process-tools.md).              |
| 13. The driver ends: SIGKILL of the driver    | The driver holds the stdin of the child. The child ended less than 0.2 s after the kill. The shell of the agent and its `sleep` ended, and the command wrote no file.                                                  |

Four more facts from these runs [R]:

- **The start of the child is about 1.5 s.** The time from the spawn to the response of `open` was 0.9
  to 1.9 s in 43 of 48 starts, and 2.0 to 5.9 s in 5. The SDK is loaded in that time. `Agent.resume`
  in a new child took about the same time as `Agent.create`.
- **One child uses 127 to 188 MB of memory** at the end of a short case (6 runs), and 239 MB after
  the long run of case 12. t3code reports about 250 MB and uses one worker for all threads for that
  reason [S, `CursorAgentSdkProcessRunner.ts`].
- **`sh` becomes the program.** The sandbox starts `sh -c <command>`. The process id that the sandbox
  reports was the process id of the program in each run.
- **An SDK agent that a new child resumes needs its `mcpServers` again.** The store of the SDK keeps
  `"needs": ["mcpServers"]` for the run, and no URL and no header [S, the store files of case 12].

## The same cases on other packages

| Packages                                                                                | SDK   | Cases         | Result [R, real]                                                         |
| --------------------------------------------------------------------------------------- | ----- | ------------- | ------------------------------------------------------------------------ |
| The published packages, with only the `@tanstack/ai` and `@tanstack/ai-harness` patches | 1.5.5 | 1 to 13       | The results of the table above. `@tanstack/ai-sandbox` had no `onStdin`. |
| The same packages                                                                       | 1.6.0 | 1 to 11       | Passed.                                                                  |
| The patched packages that Cogwork installs                                              | 1.5.5 | 1 to 4, 6, 7  | Passed.                                                                  |
| The build of the branch `patch/live-turn-cogwork-1519`                                  | 1.5.5 | 1 to 8        | Passed.                                                                  |
| The published packages, with no patch                                                   | 1.5.5 | 2, 4, 5, 6, 7 | Passed. `@tanstack/ai` had no `getLiveTurn`, so no turn was live.        |
| The stand-in SDK, no network                                                            | none  | 1, 2          | Passed. They prove the path above the SDK only.                          |

- "The published packages" are an install from the registry in a temporary folder, with the two patch
  files of Cogwork. Its `@tanstack/ai-sandbox/dist/esm/runner.js` has no `onStdin`. The same file of
  the package that Cogwork installs has it 3 times [R].
- **1.6.0 is the newest version of `@cursor/sdk`.** It came out on 2026-12-12, and the release-age
  gate of pnpm (1 day) permits it. t3code pins 1.5.5.
- The cases with no patch show that the move of the Cursor Harness does not depend on the patches: a
  turn with no person runs on the published packages.

## Where the probe is

The local branch `patch/live-turn-cogwork-1519` of `~/sites/ai` (git worktree
`~/sites/ai.worktrees/live-turn-cogwork-1519`), folder `packages/ai-acp/prototype-live-turn/cursor/`.
It is three more prototype commits: `a77778f38`, `a4061df05` and `ec8424dae`. They are not pushed.
Drop them before a pull request to TanStack AI.

```sh
cd packages/ai-acp/prototype-live-turn/cursor
npm ci --ignore-scripts
node cursor-credential.mjs status             # the credential of the earlier probe
node real-cursor-child.mjs steer              # also: cancel, question, second-turn, tool, child-dies
PROCESS=turn node real-cursor-child.mjs second-turn   # a new child for each turn
TOOL_ROUTE=mcp node real-cursor-child.mjs tool        # default: custom
KILL=group node real-cursor-child.mjs child-dies      # also: process (default), term, stdin
kill -9 <the process id of a driver that runs `cancel`>   # case 13, from a second terminal
SDK_SANDBOX=1 TOOL_ROUTE=mcp node real-cursor-child.mjs tool
SDK=fake node real-cursor-child.mjs steer     # the dry run, no network
node run-child-all.mjs <label>                # each case, one line for each, logs in out/
export PACKAGES_FROM=<cogwork>/packages/claude-code   # the packages that Cogwork installs
export SDK_FROM=<a folder with node_modules/@cursor/sdk>   # a second SDK version
```

Each real case uses the Cursor account of the credential and a small amount of usage. The credential
of the probe is in `~/.cogwork-probe/cursor-sdk/`, outside each repository. It expires on 2027-03-09.
