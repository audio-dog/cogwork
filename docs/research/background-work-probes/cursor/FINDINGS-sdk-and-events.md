# Cursor: the published SDK, the hook, the native events, the list, and the mark Tool

PROTOTYPE, not for a pull request. A part of [the Cursor findings](./FINDINGS.md). The labels are the
labels of that file. The SDK paths are below `node_modules/@cursor/sdk/dist/esm/`.

## The published SDK and the hook

1. **The published SDK has no background work that continues after a turn.**
   - The SDK gives no event for a background shell, and no call that lists or stops one. [S]
     `vendor/cursor-sdk-shared/delta-types.d.ts` 126–146 (each update of `onDelta`),
     `messages.d.ts` 102 (each message of `run.stream()`), `run.d.ts` 74–98 (`Run`), `agent.d.ts`
     8–44 (`SDKAgent`).
   - The SDK stops each background shell when the run ends. [R] `11-published.log`,
     `raw-shell.log` (1.6.0), `raw-shell-sdk-1.5.5.log` (1.5.5). The command did not complete, and
     the terminal file of the SDK says `status: aborted`.
   - The source agrees. The shell manager is in `187.js` (one line; search
     `this.runningShells=new Map`). Its `dispose()` calls `dispose()` of each shell. Its
     `enqueueShellCompletion` returns when `backgroundWorkRegistry` is not set, and no code of the
     SDK sets it (the text `backgroundWorkRegistry:` is not in `dist/esm`). [S]
2. **t3code changes the SDK with a patch.** [S] `.repos/t3code/patches/@cursor__sdk@1.5.5.patch`
   (three edits in the shell manager: `spawn`, `adopt`, `dispose`), and
   `.repos/t3code/packages/provider-cursor/src/server/CursorAgentSdk.ts` 533–565. The patched
   manager gives each new shell to `globalThis[Symbol.for("@cursor/sdk.backgroundShell")]`. A shell
   that the hook keeps is not stopped by `dispose()`. The comment at line 533 says: "The SDK kills
   an agent's background shells when its run ends and reports their exit to no one."
3. **The probe makes the same three edits in memory ("the hook").** `cursor-sdk-child.mjs` uses
   `module.registerHooks` to change the text of the SDK chunk when Node.js loads it. No file of
   `node_modules` changes. Each run with the hook reports
   `hookApplied: { spawn: 1, adopt: 1, dispose: 1 }` [R] `11.log`. For Cogwork this is the same
   decision as a patch of `@cursor/sdk`: the code depends on the minified text of one SDK version.

## The native event, the entry of the list, and what is missing

The ids: a background shell has a **shell id** (a number from 1000 to 999999, from the SDK [S]
`187.js`, `nextShellId`) and a **pid**. A Subagent has an **agent id** (a UUID in the arguments of
the `task` call).

| The native event                                 | The entry of the list                 | What is missing                                |
| ------------------------------------------------ | ------------------------------------- | ---------------------------------------------- |
| 1. `tool-call-started`, type `shell`             | None                                  | A mark that the command goes to the background |
| 2. `tool-call-completed`, type `shell`           | None                                  | The shell id, the pid, the real exit code      |
| 3. The terminal file of the SDK                  | None (the probe does not watch it)    | It is not an API                               |
| 4. The hook, at the start of a shell             | `background.started`, kind `command`  | Nothing                                        |
| 5. The hook, `shell.onComplete`                  | `background.ended`                    | `outputPath` was absent in each run            |
| 6. The hook, a steer during a foreground command | `background.started`                  | A reason                                       |
| 7. `tool-call-started`, type `task`              | `background.started`, kind `subagent` | Nothing, for a Subagent in the turn            |
| 8. `tool-call-delta`                             | None (the events of the Subagent)     | Nested Subagents                               |
| 9. `tool-call-completed`, type `task`            | `background.ended`                    | It does not come after a cancel                |
| 10. The stdout of the child program closes       | `process.ended`                       | Which shells continue                          |
| 11. The mark Tool call (a Cogwork Tool)          | `background.marked`                   | Nothing                                        |

The details of each row:

1. `onDelta` gives `callId`, `toolCall.args.command`, and sometimes `timeout`. The event is the same
   for a foreground command and a background command [R] `raw-shell.log`.
2. `result.value` has `exitCode`, `signal`, `stdout`, `stderr`, `executionTime`. For a background
   command it comes when the command starts in the background, with `exitCode: 0` [R]
   `raw-shell.log`, `11-published.log`. The list of a product must not use it as the end of the
   command.
3. The file is `~/.cursor/projects/<name of the work folder>/terminals/<shell id>.txt`. Its header
   has `pid`, `cwd`, `command`, `title`, `status` (`running`, `aborted`, `succeeded`) and
   `started_at`. Its footer has `exit_code`, `elapsed_ms` and `ended_at`. It is the only place of
   the published SDK that has the shell id and the pid [R] `11-published.log`. After a SIGKILL of
   the child it says `running` and does not change [R] `P-kill.log`.
4. The hook gets `conversationId`, `toolCallId`, `command`, `description`, `shell.id`, `shell.pid`,
   `shell.abort()` and `shell.onComplete()`. The fact is
   `background.started { id: shell id, kind: "command", label: command }`. It comes 1.2 s to 2.3 s
   after `tool-call-started` [R] `11.log`, `P-term-nostop.log` (up to 6.9 s in a run before). The
   OS process starts at that time [R] `raw-shell.log`.
5. The completion has `code`, `signal`, `aborted` and `outputPath`. The outcome of the fact is
   `completed` (code 0), `failed` (other code) or `stopped` (`aborted`) [R] `11.log`,
   `11-stop-one.log`. The output is in the terminal file.
6. The SDK moves the foreground command to the background, and the tool call ends with
   `exitCode: 0`. The event does not say that a steer moved the command [R] `14.log`,
   `12-delivered.log`.
7. The arguments are `description`, `prompt`, `agentId`, `model` and `mode`. The fact is
   `background.started { id: args.agentId, kind: "subagent" }` [R] `11b.log`.
8. It has the `callId` of the `task` call and `taskUpdate` (one event of the Subagent) [R]
   `raw-subagent.log`. The types say "one level only" [S] `delta-types.d.ts` 97–101.
9. `result.value` has `isBackground`, `backgroundReason`, `durationMs`, `agentId` and
   `conversationSteps`. The fact is `background.ended` when `isBackground` is `false` [R] `11b.log`.
   After a cancel of the run, this event does not come: the adapter ends the item at the end of the
   run [R] `12-real.log`. For `isBackground: true` the types give no later event [S]
   `tool-call-types.d.ts` 551–565. It did not occur in a run.
10. The fact is `process.ended { reason }` [R] `P-kill.log`.
11. The Tool gets `id` and `mark`. The fact is `background.marked { id: shell id, mark }` [R]
    `11.log`.

A background shell event comes on the connection to the child program. It does not come through a
`chat()` call: the exit of the shell came when the SDK had no run and the session had no turn [R]
`11.log` (`activeRun: null`, `activeOperations: 0`).

## The mark Tool on Cursor

- **An id matches: the shell id.** The agent gets the shell id and the pid from the SDK, and it
  wrote the two in its reply [R] `11.log` (`962493 12793`), `11-published.log` (`787343 11969`). The
  hook gives the same shell id and the same pid [R] `11.log`. The terminal file has the same two
  values [R] `11-published.log`.
- In each run the agent gave the shell id to the mark Tool, and the adapter found the item by the
  id [R] `11.log`, `11-mcp.log`, `11-sdk-sandbox.log`, `11-via-send.log`, `no-patch-11.log`, and the
  five `P-*.log`. `mark()` of the adapter also accepts the pid, as t3code does [S]
  `.repos/t3code/packages/provider-cursor/src/server/adapter.ts` 3659–3670. The pid path did not
  run.
- **The two tool paths ran.**
  - A custom tool of the SDK (`local.customTools`). The agent sees it as a tool of the MCP server
    `custom-user-tools` [R] `Q.log`, [S] `options.d.ts` 390–400. It ran with the sandbox of the SDK
    off and on [R] `11.log`, `11-sdk-sandbox.log`.
  - The HTTP tool bridge of `@tanstack/ai-sandbox` as an MCP server (`tanstack`). It ran with the
    sandbox of the SDK off (Full access) [R] `11-mcp.log`. With the sandbox on, the SDK refused the
    call: "User rejected MCP: tanstack-mark - Local SDK runs cannot request interactive approval
    for this MCP tool call" [R] `11-mcp-sdk-sandbox.log`.
- The mark Tool does not block: it records `background.marked` and returns `{ matched, id, by }`.
- **On the published SDK the mark Tool has no item of the SDK to mark.** The shell ends with the
  turn, so the turn itself holds the thread [R] `11-published.log`.
- **With the Cogwork Tool of choice 3, the id is the id that Cogwork made** (`command-1`) [R]
  `background-tool.log`.
- **The stop of one shell.** The SDK has no public call [S] `run.d.ts` 74–98, `agent.d.ts` 8–44.
  With the hook, `shell.abort()` of the shell object stops one shell, and the other shell continues
  [R] `11-stop-one.log`. t3code does the same: it keeps `stop: () => shell.abort()` for each shell
  and calls it in `stopTask` [S] `CursorAgentSdk.ts` 552, `adapter.ts` 3674–3678.
