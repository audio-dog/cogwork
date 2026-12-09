# What ran

Part of [the Codex adapter on `codex app-server`](./codex-app-server-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The probe

One file, `codex-probe-adapter.mjs`, is a text adapter on `BaseTextAdapter`. It has no import of a
TanStack AI package: the driver gives each one. So the same file runs on each set of packages.

- **The process.** `sandbox.process.spawn("codex app-server")`. The handle has an open stdin in the
  published `@tanstack/ai-sandbox` 1.7.2. The adapter splits the lines of the stdout itself.
- **The events.** `translateThreadEvents`, which `@tanstack/ai-codex` exports, with no change. A map
  of about 130 lines turns each app-server notification into the `codex exec` event that the
  translator reads.
- **The live turn.** `getLiveTurn` of the patched `@tanstack/ai`. `onSteer` sends `turn/steer`.
  `request` holds the answer of a server request.
- **`config.process`.** `turn`: one app-server for each turn, and `thread/resume` in each later turn.
  `session`: the adapter object keeps one app-server for each thread.

The first probe of this adapter, from the patch ticket, used `spawnNdjson` with the patched
`onStdin` option. This one replaces it.

## The cases

Each case is one process: `node real-codex.mjs <case>`. `node run-all.mjs` runs them all. The table
has the last run [R, real]: codex-cli 0.175.0, and the patched packages of
`packages/claude-code/node_modules` in Cogwork (`@tanstack/ai` 1.12.0, `@tanstack/ai-sandbox` 1.7.2,
`@tanstack/ai-harness` 0.8.0), with `@tanstack/ai-codex` 1.3.0 of `packages/codex-cli`. The process
mode is `turn`. Cases 1 to 13, 15 and 19 use one `@tanstack/ai-harness` session. Cases 14 and 16 to
18 call `chat()` as the Cogwork engine does today, with no live turn.

The settings: `approvalPolicy: "untrusted"`, `sandbox: "workspace-write"`,
`approvalsReviewer: "user"`. Cases 14, 16 and 17 use `approvalPolicy: "never"`.

| Case                                                   | Result                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Steer during a tool call (`sleep 12`)               | Reply `BRAVO`. 1 process, 1 Codex turn, 1 model call. Codex accepted the steer at once (the response of `turn/steer`, 7.2 s) and recorded it when the command ended (16.4 s). `deliver` resolved then, and the session recorded the join.                                                 |
| 2. Steer after the reply started                       | Reply `1` to `40`, `ALPHA`, then `BRAVO`. 1 process, 1 Codex turn. Codex opens the turn again for a steer that comes during its last answer.                                                                                                                                              |
| 3. Steer right after `turn/start`                      | Reply `BRAVO`. 1 process, 1 Codex turn.                                                                                                                                                                                                                                                   |
| 4. Approval wait                                       | Wait `Approve command: /bin/zsh -lc 'echo hi > made.txt'`. During 6 s: the turn is open, the process is alive, no file. After the answer: reply `DONE`, the file is there.                                                                                                                |
| 5. Denial                                              | The adapter answers `decline`. Reply `REFUSED`, no file. Codex has no field for a reason.                                                                                                                                                                                                 |
| 6. Question                                            | Wait `Which color do you choose?` with one option for red and one for blue. Answer `blue`, reply `blue`. The switch is the feature `default_mode_request_user_input`.                                                                                                                     |
| 7. Question in Plan mode                               | The same result, with `collaborationMode: plan` and no feature switch.                                                                                                                                                                                                                    |
| 8. Two questions in one request                        | One wait with two properties, `color` and `size`. The answers `blue` and `large` give the reply `blue large`.                                                                                                                                                                             |
| 9. Cancel during a wait                                | The turn rejects with `Cancelled.` after 5 ms. The process is gone after 56 ms, with exit code 0. No file.                                                                                                                                                                                |
| 10. The process stops before Codex takes the steer     | The driver stops the app-server with `SIGKILL`, 1 s after Codex accepted the steer. The turn fails: `The app-server ended before turn/completed.` The steer is not in the failed turn. The session runs the steer as the next turn: a second process with `thread/resume`, reply `BRAVO`. |
| 11. Stop while Codex has a steer in its queue          | The turn rejects after 63 ms. Codex does not run the steer. Then `@tanstack/ai-harness` runs the steer as a new turn: a second process, reply `BRAVO`. See [the results for other tickets](./codex-app-server-adapter-decision.md).                                                       |
| 12. A second turn                                      | Turn 1: "remember the word PELICAN". Turn 2, in a new process with `thread/resume`: reply `PELICAN`. The same Codex thread id.                                                                                                                                                            |
| 13. "For the session", then the same command in turn 2 | Codex asks again in turn 2. See the process modes below.                                                                                                                                                                                                                                  |
| 14. A Tool of `chat()`, no live turn                   | The agent calls the tool through the bridge: 1 host call, reply `PELICAN`. The bridge is one `mcp_servers` entry in the `config` of `thread/start`.                                                                                                                                       |
| 15. Approval of a bridged Tool                         | The request is `mcpServer/elicitation/request`. Wait `tanstack: Allow the tanstack MCP server to run tool "secret_word"?`. Host calls before the answer: 0. After it: 1.                                                                                                                  |
| 16. Structured output                                  | `chat()` with `outputSchema`. The events `structured-output.start` and `structured-output.complete` come with the object `{ "capital": "Paris", "countryCode": "FR" }`.                                                                                                                   |
| 17. Instructions                                       | `chat()` with a system prompt "the last word of each reply must be ZEBRA". The adapter gives it as `developerInstructions`. Reply `ALPHA ZEBRA`. The stream has the event `codex.session-id`.                                                                                             |
| 18. An approval with no live turn                      | The adapter answers `decline` at once. Reply `REFUSED`, no file.                                                                                                                                                                                                                          |
| 19. A command that stays in the background             | The agent starts `sleep` and ends its turn. After the turn, the command does not run: it ended with the app-server.                                                                                                                                                                       |

In each case the wrapper of the CLI recorded: the working folder is the folder of the sandbox, and a
variable that only the driver process has is absent. The process got 11 variables: two of the probe,
and what the sandbox gives (`HOME`, `LANG`, `PATH`, `TMPDIR`, `USER` and four that the shell sets).

## The two process modes

The same cases with `PROCESS=session` [R, real]: the adapter object keeps the app-server of a thread.

| Case                                                                                      | One process for each turn                                        | One process for the thread                                                                                 |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| The start of turn 1 (process, `initialize`, `thread/start`)                               | 148 ms to 341 ms                                                 | The same.                                                                                                  |
| The start of turn 2                                                                       | A new process and `thread/resume`: 244 ms to 556 ms.             | The thread is in memory: 0 ms. `turn/start` answers after 11 ms to 19 ms.                                  |
| "For the session", then the same command in turn 2 (the adapter sends `acceptForSession`) | Codex asks again.                                                | Codex does not ask again.                                                                                  |
| A command that stays in the background                                                    | Gone after turn 1.                                               | Runs after turn 1 and after turn 2. Gone when the process ends.                                            |
| Cancel during a wait                                                                      | The turn rejects after 5 ms. The process is gone after 56 ms.    | The turn rejects after 3 ms. The process stays, and takes the next turn.                                   |
| Stop while Codex has a steer in its queue                                                 | Codex does not run the steer. The next turn is in a new process. | Codex does not run the steer. The next turn is in the same process, and the thread has the steer one time. |
| The process stops before Codex takes the steer                                            | The next turn resumes the thread in a new process.               | The same: the adapter finds that its process ended.                                                        |
| Steer, approval, question                                                                 | Passed.                                                          | Passed.                                                                                                    |

The times are from three runs of the second-turn case in each mode, with no other case in progress.

Codex does not offer `acceptForSession` for the command of case 13. `availableDecisions` has
`accept`, `acceptWithExecpolicyAmendment` and `cancel`. Codex accepts `acceptForSession` when the
adapter sends it [R].

## The same cases on other packages

| Packages                                                                                | Cases           | Result [R, real]                                                     |
| --------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------- |
| The patched packages that Cogwork installs                                              | 1 to 19         | Passed (the table above).                                            |
| The published packages, with only the `@tanstack/ai` and `@tanstack/ai-harness` patches | 1 to 18         | Passed. `@tanstack/ai-sandbox` had no `onStdin`.                     |
| The published packages, with no patch                                                   | 14, 16, 17, 18  | Passed. `@tanstack/ai` had no `getLiveTurn`, so no turn was live.    |
| The CLI binary itself, with no wrapper                                                  | 1, 9, 12        | Passed.                                                              |
| `initialize` with no `experimentalApi`                                                  | 1, 4, 6, 15, 16 | Passed. Plan mode needs `experimentalApi` (ran in the patch ticket). |

The build of the branch `patch/live-turn-cogwork-1519` did not run: it has no build of
`@tanstack/ai-codex`. Its source is the source of the patches that Cogwork installs.

## Not run

- **An approval of a file change.** The agent of this machine has no tool that edits a file. Its tools
  are `exec_command`, `write_stdin`, `request_user_input`, the MCP tools and the collaboration tools
  [R, the agent listed them]. It makes a file with a shell command, and that is a command approval.
  The shape of `item/fileChange/requestApproval` is in the schema that the CLI writes [R].
- **`item/permissions/requestApproval`.** No case made Codex send it.

## Where the probe is

The local branch `patch/live-turn-cogwork-1519` of `~/sites/ai` (git worktree
`~/sites/ai.worktrees/live-turn-cogwork-1519`), folder `packages/ai-acp/prototype-live-turn/codex/`.
It is two prototype commits: `12fcb07c4`, `cb08114e7`. They are not pushed. Drop them before a pull
request to TanStack AI.

```sh
cd packages/ai-acp/prototype-live-turn/codex
export PACKAGES_FROM=<cogwork>/packages/claude-code:<cogwork>/packages/codex-cli
node real-codex.mjs steer            # one case
node run-all.mjs                     # all cases, one process for each turn
PROCESS=session node run-all.mjs     # all cases, one process for the thread
```

A case that resumes a thread makes a thread file in `~/.codex/sessions`. The other cases use
`ephemeral: true`.
