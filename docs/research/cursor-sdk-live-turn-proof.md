# What ran

Part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The probe

Three files and a stand-in SDK. The probe from the patch ticket had a steer and a cancel, and it could
not run: it had no credential. This ticket added the credential, the waits, and the real runs.

- **`cursor-probe-adapter.mjs`** is a TanStack text adapter. Each `chatStream` call is one SDK run:
  `agent.send(prompt)`. It reads the live turn with `getLiveTurn` of the patched `@tanstack/ai`.
  - `onSteer` calls `run.steer(text)`, as t3code does.
  - The abort signal calls `run.cancel()`.
  - `request` with the kind `question` comes from a custom tool, `ask_person`.
  - `request` with the kind `approval` comes from a hook. See
    [a wait for a person](./cursor-sdk-live-turn-waits.md).
- **`cursor-credential.mjs`** holds the credential as t3code does. See
  [the sign-in](./cursor-sdk-live-turn-sign-in.md).
- **`real-cursor.mjs`** is the driver. It opens one `@tanstack/ai-harness` session for each case.
- **The SDK runs in the process of the probe.** It has no `cursor-agent` process. The probe did not
  start the SDK through the sandbox of `withSandbox`. A second probe did that on 2026-12-15: see
  [the child process](./cursor-sdk-live-turn-child-process.md).

The settings of the SDK agent: `settingSources: []`, `sandboxOptions: { enabled: false }`,
`autoReview: false`, and a JSONL agent store in the folder of the probe. The hook cases use
`settingSources: ["project"]`. The sandbox cases use `sandboxOptions: { enabled: true }`.

## The cases

Each case is one process: `node real-cursor.mjs <case>`. The table has the runs of 2026-12-09 [R,
real]: `@cursor/sdk` 1.5.5, Node.js 22.23.1, macOS 26.5.2 on arm64, and the packages of the branch
`patch/live-turn-cogwork-1519` (`@tanstack/ai` 1.12.0, `@tanstack/ai-harness` 0.8.0). The source of
that branch is the source of the patches that Cogwork installs.

| Case                                                 | Result                                                                                                                                                                                                                             |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Steer during a tool call (`sleep 12; echo slept`) | Reply `BRAVO`. 1 SDK run, 1 model call. `run.steer` answered `complete_delivered`. The steer went in 3.0 s after the tool call started. The tool call ended 0.2 s later: `status: success`, `exitCode: 0`, empty output, 3,346 ms. |
| 2. The same steer, and the command writes a file     | Reply `BRAVO`. The file was not there at the end of the turn, and not 16 s after the start of the command. No `sleep` process stayed. The steer stopped the command.                                                               |
| 3. Steer with no tool call (the model counts to 40)  | The steer went in after 1.6 s. Reply: `one` to `forty`, then `BRAVO`. `complete_delivered`, 1 SDK run, 1 model call.                                                                                                               |
| 4. Cancel during a tool call                         | The turn rejected with `Cancelled.` after 32 ms. `run.cancel()` resolved after 25 ms, and the SDK run ended with `cancelled` after 31 ms. The command did not write its file.                                                      |
| 5. Question through the custom tool                  | Wait `Which colour do you prefer?`, with a schema of the options `red` and `blue`. During 6 s: the turn is open, the SDK run did not end. Answer `blue`, reply `BLUE`. 1 SDK run, 1 model call.                                    |
| 6. Approval through the hook, approve                | Wait `Approve command: echo made > made.txt`. During 6 s: the turn is open, no file. After the answer: reply `DONE`, the file is there.                                                                                            |
| 7. Approval through the hook, deny                   | The tool call ended with an error: `Command execution was blocked by a hook: The person denied this command.` Reply `DENIED`, no file.                                                                                             |
| 8. Approval after 75 s                               | Passed. The agent had put `timeout: 30000` on the shell call. The wait of the hook did not use that time.                                                                                                                          |
| 9. Approval after 330 s                              | Passed. The SDK run took 336 s. Reply `DONE`, the file is there.                                                                                                                                                                   |
| 10. Cancel during the approval wait                  | `request` rejected with `Cancelled.` The adapter answered the hook with `deny`. The turn rejected after 31 ms, and the SDK run ended after 29 ms. No file.                                                                         |
| 11. The hook file in a second folder                 | The adapter passed the folder as `dirs`. The SDK did not run the hook: the command ran with no wait.                                                                                                                               |
| 12. The `preToolUse` hook, a file write, deny        | The agent used its file write tool. The hook got `tool_name: "Read"` with the path of the new file. After the denial, the write ended with an error: `The person denied this command.` Reply `DENIED`, no file.                    |
| 13. The question tool of the agent itself            | The prompt asked for the AskQuestion tool. The agent made no tool call and replied `NOTOOL`.                                                                                                                                       |
| 14. The sandbox, a write to `/private/tmp`           | The command ran and wrote the file. No wait.                                                                                                                                                                                       |
| 15. The sandbox, a write below the home folder       | The command ended with exit code 1: `operation not permitted`. Reply `DENIED`. No wait, and no request to the adapter.                                                                                                             |
| 16. A second turn                                    | Turn 1: "remember the word PELICAN", reply `OK`. Turn 2: reply `PELICAN`. 1 SDK agent, 2 SDK runs.                                                                                                                                 |
| 17. A key that is not valid                          | `Cursor.me({ apiKey })` rejected with `AuthenticationError: Invalid User API Key`. The probe saved nothing.                                                                                                                        |

Three more facts from these runs [R]:

- **An approval wait shows as a wait of the kind `question`** in the session. This is the gap that
  the Claude Code and Codex prototypes found.
- **The custom tool shows as an MCP tool call.** The tool call has the type `mcp`, with
  `providerIdentifier: "custom-user-tools"` and `toolName: "ask_person"`.
- **The first tool call was slow one time.** In case 5 the tool call started after 22.6 s. In the
  same case on the packages of Cogwork it started after 5.8 s. The cause was not examined.

## The same cases on other packages

| Packages                                   | Cases   | Result [R, real]                                                             |
| ------------------------------------------ | ------- | ---------------------------------------------------------------------------- |
| The packages of the patch branch           | 1 to 17 | Passed (the table above).                                                    |
| The patched packages that Cogwork installs | 1, 5, 6 | Passed: `BRAVO` with `complete_delivered`, `BLUE`, and `DONE` with the file. |
| The stand-in SDK, no network               | 1, 4    | Passed. They prove the path above the SDK only.                              |

The packages of Cogwork are those of `packages/claude-code/node_modules`: `@tanstack/ai` 1.12.0 and
`@tanstack/ai-harness` 0.8.0 with their patches, `@tanstack/ai-sandbox` 1.7.2,
`@tanstack/ai-persistence` 1.2.0, and `@tanstack/ai-sandbox-local-process` 1.0.1.

## Not run

- The SDK in a child process, started through the sandbox, ran on 2026-12-15, with a resume of an SDK
  agent in a new process and with `@cursor/sdk` 1.6.0. See
  [the child process](./cursor-sdk-live-turn-child-process.md).
- **A steer that the service does not deliver** (`revert_to_followup`, or `queued`). The patch ticket
  ran it with the stand-in SDK only.
- **A steer during an open wait, and many steers.**
- **A steer with an image.** `run.steer` takes text only [S].
- **The cases of this part on a version after 1.5.5.**
- **A tool call of a `Task` Subagent, and an MCP tool call, with the hook.**
- **Windows and Linux.**

## Where the probe is

The local branch `patch/live-turn-cogwork-1519` of `~/sites/ai` (git worktree
`~/sites/ai.worktrees/live-turn-cogwork-1519`), folder `packages/ai-acp/prototype-live-turn/cursor/`.
It is two prototype commits: `423fe1d0d` (with the Codex probe) and `f67f93739`. They are not pushed.
Drop them before a pull request to TanStack AI.

```sh
cd packages/ai-acp/prototype-live-turn/cursor
npm ci --ignore-scripts
node cursor-credential.mjs sign-in --open     # or: paste. One time.
node real-cursor.mjs steer                    # also: steer-effect, late-steer, cancel, second-turn
node real-cursor.mjs question
node real-cursor.mjs approval                 # APPROVE=no denies. PERSON_WAIT_MS=330000 waits longer.
node real-cursor.mjs approval-cancel
HOOK_ROOT=extra node real-cursor.mjs approval # the hook file in a second folder
HOOK_EVENT=preToolUse WRITE_TOOL=1 APPROVE=no node real-cursor.mjs approval
node real-cursor.mjs ask-native
OUTSIDE="$HOME/.cogwork-probe/outside.txt" node real-cursor.mjs sandbox
SDK=fake node real-cursor.mjs steer           # the dry run, no network
```

Each real case uses the Cursor account of the credential and a small amount of usage. The credential
of the probe is in `~/.cogwork-probe/cursor-sdk/`, outside each repository.
