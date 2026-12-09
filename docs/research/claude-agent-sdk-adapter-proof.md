# What ran

Part of [the Claude Code adapter on the Claude Agent SDK](./claude-agent-sdk-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The probe

The probe is one file: `claude-sdk-probe-adapter.mjs` (656 lines, 67 of them comment lines). It is a
text adapter on `BaseTextAdapter`. It has no import of a TanStack AI package or of the SDK: the driver
gives each function to it. Thus the same file ran on three sets of packages.

| Part of the live-turn contract | In the probe                                                                                                                                                                                                                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveTurn.onSteer(deliver)`    | `deliver` sends a user message with a uuid and `priority: "next"`. It resolves when the CLI takes the steer: a `command_lifecycle` frame with the state `started`, or a frame that returns the uuid. It rejects when the CLI removes the steer, and when the CLI ends first. |
| `liveTurn.request`, approval   | The `canUseTool` callback of the SDK. The answer of the person is its result.                                                                                                                                                                                                |
| `liveTurn.request`, question   | The same callback, for the tool `AskUserQuestion`. The answers go back as `updatedInput`.                                                                                                                                                                                    |
| Cancel (`signal`)              | `interrupt({ cancelQueued: true })`, then the end of the input, then `close()`.                                                                                                                                                                                              |
| The process                    | `spawnClaudeCodeProcess` calls `sandbox.process.spawn`.                                                                                                                                                                                                                      |
| The AG-UI events               | `translateSdkStream` of `@tanstack/ai-claude-code`, with no change.                                                                                                                                                                                                          |
| The Tools of `chat()`          | The HTTP bridge of `@tanstack/ai-sandbox`, given to the SDK as one `mcpServers` entry.                                                                                                                                                                                       |
| `outputSchema` of `chat()`     | The `outputFormat` option of the SDK.                                                                                                                                                                                                                                        |

The probe starts one CLI process for each model call, as the patched adapter does. A later model
call of the same thread uses the `resume` option with the session id of the first call.

## The 15 cases

Each case is one process: `node real-claude-sdk.mjs <case>`. `node run-all.mjs` runs them all. The
table has the last run [R, real]: SDK 0.3.337, Claude Code 2.1.337, and the patched packages of
`packages/claude-code/node_modules` in Cogwork (`@tanstack/ai` 1.12.0, `@tanstack/ai-sandbox` 1.7.2,
`@tanstack/ai-claude-code` 1.2.0, `@tanstack/ai-harness` 0.8.0). Cases 1 to 11 use one
`@tanstack/ai-harness` session. Cases 12 to 15 are named below.

| Case                                       | Result                                                                                                                                                                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Steer during a tool call (`sleep 12`)   | Reply `BRAVO`. 1 CLI start, 1 model call. The steer frames: `queued`, then `started` at the tool result, then `completed`. The session kept the steer as a waiting input from `queued` to `started` (6.8 s to 17.2 s in one run), then it recorded the join.                            |
| 2. Steer after the reply started           | Reply `1` to `30`, then `BRAVO`. 1 CLI start, 1 model call. The CLI wrote two `result` frames in one process. The probe drops the first one.                                                                                                                                            |
| 3. Approval wait                           | Wait `Approve Bash: echo hi > made.txt`. During 6 s: the turn is open, the CLI is alive, no file. After the answer: reply `DONE`, the file is there.                                                                                                                                    |
| 4. Denial with a reason                    | Reply `Keep the folder empty.` (the reason of the person). No file.                                                                                                                                                                                                                     |
| 5. Question                                | Wait `Red or blue?` with the examples `Red`, `Blue`. Answer `blue`, reply `blue`.                                                                                                                                                                                                       |
| 6. Question in `bypassPermissions` mode    | The same result. This is the mode of the `full` profile.                                                                                                                                                                                                                                |
| 7. Cancel during a wait                    | The turn rejects with `Cancelled.` after 67 ms. The CLI is gone after 67 ms, with exit code 1 and no signal. No file. Other runs: 81 ms to 224 ms.                                                                                                                                      |
| 8. The CLI fails before it takes the steer | The driver stops the process group of the CLI with `SIGKILL`, 1 s after `queued`. The turn fails: `The CLI ended before the result of the turn.` The steer is not in the failed turn. The session runs the steer as the next turn: a second CLI process with `--resume`, reply `BRAVO`. |
| 9. The CLI removes the steer               | The driver calls `cancelAsyncMessage`, 1 s after `queued`. The CLI writes `cancelled`. The steer stays a waiting input until the model call ends with `ALPHA`. Then the same turn makes a second model call with the steer: reply `BRAVO`. 2 CLI starts, 2 model calls.                 |
| 10. Stop while a steer is in the queue     | The CLI writes `cancelled` for the steer and does not run it. The turn rejects after 85 ms. Then `@tanstack/ai-harness` runs the steer as a new turn. See [the results for other tickets](./claude-agent-sdk-adapter-decision.md).                                                      |
| 11. The person takes the steer back        | `session.cancelInput` answers `rejected: not_waiting` while the steer is in the queue of the CLI. The steer then runs: reply `BRAVO`. See the same part.                                                                                                                                |
| 12. A Tool of `chat()`, no live turn       | `chat()` with one host tool, as the engine calls the adapter. The CLI calls the tool through the bridge: 1 host call, reply `PELICAN`.                                                                                                                                                  |
| 13. Approval of a bridged Tool             | A session with the same tool and no allow rule. Wait `Approve mcp__tanstack__secret_word: {}`. Host calls before the answer: 0. After it: 1.                                                                                                                                            |
| 14. Structured output                      | `chat()` with `outputSchema`. The events `structured-output.start` and `structured-output.complete` come with the object `{ "capital": "Paris", "countryCode": "FR" }`.                                                                                                                 |
| 15. Native settings                        | The `settings` object of the SDK with a rule `permissions.deny: ["Bash(echo:*)"]`. The CLI refuses the command with no question to the person. Reply `REFUSED`, no file.                                                                                                                |

In each case the wrapper of the CLI recorded: the working folder is the folder of the sandbox, and a
variable that only the driver process has is absent.

## The same cases on other packages

| Packages                                                                                | Cases                       | Result [R, real]                                                                                       |
| --------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------ |
| The build of the branch `patch/live-turn-cogwork-1519`                                  | 1 to 11, 15                 | Passed.                                                                                                |
| The patched packages that Cogwork installs                                              | 1 to 15                     | Passed (the table above).                                                                              |
| The published packages, with only the `@tanstack/ai` and `@tanstack/ai-harness` patches | 1, 2, 3, 5, 7, 8, 9, 12, 14 | Passed. `@tanstack/ai-claude-code` had no `live-turn.js`, and `@tanstack/ai-sandbox` had no `onStdin`. |
| The CLI binary itself, with no wrapper                                                  | 1, 7                        | Passed. The command of the sandbox was the path of `claude`.                                           |

## How the sandbox starts the CLI

- The SDK calls `spawnClaudeCodeProcess` with a command, arguments and an environment. The probe
  quotes them into one command line for `sandbox.process.spawn` [R].
- The probe sets the `env` option of the SDK to its own variables. The default is `process.env`, and
  that would give the daemon environment to the CLI. The SDK then adds four variables:
  `BUN_ENABLE_CRASH_REPORTING`, `CLAUDE_AGENT_SDK_VERSION`, `CLAUDE_CODE_ENTRYPOINT`,
  `CLAUDE_CODE_SDK_READS_SESSION_STATE` [R]. The CLI had 16 variables: these four, the three of the
  probe, and what the sandbox gives (`HOME`, `LANG`, `PATH`, `TMPDIR`, `USER` and four that the shell
  sets) [R].
- The flags that the SDK gives the CLI [R]: `--output-format stream-json`, `--input-format
  stream-json`, `--verbose`, `--model`, `--permission-prompt-tool=stdio`, `--setting-sources`,
  `--permission-mode`, `--include-partial-messages`. With an MCP server: `--await-initialize`, and no
  `--mcp-config`. With `outputFormat`: `--json-schema=<the schema>`. With `settings`: `--settings`.
- **A defect in the first probe, corrected.** `wait()` of the local-process sandbox resolves
  `code ?? 0` [S, `ai-sandbox-local-process/src/handle.ts`]. So a CLI that a signal stopped reports
  exit code 0, and the SDK reads a clean end. The first probe then gave no `RUN_ERROR`, and the
  engine tried to run the open `Bash` call itself (`Unknown tool: Bash`) [R]. The correction: a
  stream that ends with no last `result` is a failed turn. An adapter must not use the exit code of
  the sandbox to find a failure.

## Where the probe is

The local branch `patch/live-turn-cogwork-1519` of `~/sites/ai` (git worktree
`~/sites/ai.worktrees/live-turn-cogwork-1519`), folder
`packages/ai-claude-code/prototype-live-turn/sdk/`. It is three prototype commits: `9245060a6`,
`c689bb49b`, `a7a50269c`. They are not pushed. Drop them before a pull request to TanStack AI.

```sh
cd packages/ai-claude-code/prototype-live-turn/sdk
npm install --ignore-scripts --omit=optional --omit=peer   # 5.2 MB, no 412 MB CLI binary
node real-claude-sdk.mjs steer                             # one case, on the build of the worktree
PACKAGES_FROM=<cogwork>/packages/claude-code node run-all.mjs   # all cases, on the packages of Cogwork
node raw-sdk.mjs steer    # the SDK with no TanStack AI code
node raw-cli.mjs steer    # the CLI with no SDK
```
