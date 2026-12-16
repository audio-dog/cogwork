# The Harness events that the timeline needs: Cursor, detail for TL-1 to TL-8

Part of [the Cursor part](./harness-events-for-timeline-cursor.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### TL-1: the start and the end of a turn

- **Start.** `agent.send(message, options)` resolves with a `Run` (`SDK/agent.d.ts:15`). `Run.id` is
  `run-<uuid>` [R, `PROBE/out/sdk-latest-steer.log:169`]. The SDK has no update for the start. The
  probe makes `RUN_STARTED` itself, before the call (`PROBE/cursor-child-adapter.mjs:407`). So the
  start time is a time of the adapter [I].
- **End.** `run.wait()` gives `RunResult.status`: `finished`, `error`, or `cancelled`
  (`SDK/run.d.ts:6-7`, `:44-60`). `RunResult.durationMs` is the duration
  [R, `13570` in `sdk-latest-steer.log:171`; `6482` with the status `cancelled` in
  `sdk-latest-cancel.log:173-174`].
- **`turn-ended`** comes at the end of the work of the model, with the usage
  (`delta-types.d.ts:58-67`). t3code uses it as a flag (`T3/adapter.ts:2512-2516`).
- **The end reason has three values and no detail for a cancel.** `RunError` has `message` and
  `code?` (`SDK/run.d.ts:40-43`). A cancel has no reason field. The reason "the person stopped" is
  known to Cogwork, not to the SDK: a `Cogwork event` [I].
- **The steer point.** `user-message-appended` comes in the stream at the point where the turn got
  the steer (`delta-types.d.ts:28-31`). Its text is the steer text
  [R, `sdk-latest-steer.log:181-183`]. The first message of a turn gives no `user-message-appended`:
  the list is empty in each run with no steer [R, `sdk-latest-cancel.log:179`].
- **A steer does not end the run on Cursor.** 1 run and 1 model call [R, the note
  `cursor-sdk-live-turn-proof.md`, cases 1 and 3]. So the work before the steer and the work after it
  are in one run. "Continued for..." needs the steer point. "Superseded attempt" does not come from
  the SDK. It applies only when the SDK answers `revert_to_followup` and Cogwork starts a new turn:
  a `Cogwork event` [I].
- **Work and final reply.** No field marks the final reply. `RunResult.result` is the text of the
  last assistant message of the run [S, `SDK/index.js`, search for `finalAssistantText(){`]. A tool
  call or a thinking block ends an assistant message. So the final reply is the text after the last
  tool call, and it is equal to `RunResult.result` [I].
- **Durations inside a turn:** `step-completed.stepDurationMs` (`delta-types.d.ts:92-96`) and
  `thinking-completed.thinkingDurationMs` (`:24-27`).

### TL-2: stable ids

- `Run.id` and `Run.agentId` (`SDK/run.d.ts:61-64`). The agent id is `agent-<uuid>`
  [R, `sdk-latest-tool-custom.log`, `agentId`]. `Agent.resume(agentId, options)` opens the same agent
  in a new process [R, the note `cursor-sdk-live-turn-child-process.md`].
- `callId` and `modelCallId` on each tool update (`delta-types.d.ts:8-13`).
- `AgentMessage.uuid`, from `Agent.messages.list` (`SDK/agent.d.ts:200-205`). t3code reads it for a
  snapshot (`T3/adapter.ts:3744-3760`). This is a separate call.
- A `text-delta` has no id. The probe makes ids of its own (`probe-message-N`).

### TL-4, TL-5, TL-6: the reply text

- The text comes as `text-delta` updates [R, each case of the probe].
- **Markdown** is an inference: no type of the SDK names a format.
- **File references.** Not found. A search of `T3/` and of `apps/web/src` of t3code gives no code for
  a Cursor form of a file reference. The IDE agent of Cursor writes a code citation as a fence with
  `startLine:endLine:path` [I]. No run of the SDK agent shows if it does the same.

### TL-7: lifecycle lines

- **Interrupt.** `run.cancel()` (`SDK/run.d.ts:70`), then `RunResult.status: "cancelled"`. The run
  ended 25 to 47 ms after the cancel [R, the note `cursor-sdk-live-turn-child-process.md`]. t3code
  keeps its own flag `context.interrupted` and shows `interrupted`, not `cancelled`
  (`T3/adapter.ts:3694`, `:2820-2838`).
- **The model in use.** No update confirms it. `RunResult.model` and `Run.model` are a
  `ModelSelection` (`SDK/run.d.ts:51`, `:77`). `SDKAgent.model` changes "after each successful
  `send({ model })`" (`SDK/agent.d.ts:10-14`). The service sends `routedModel`, and the SDK drops it.
  Not verified: the value of `RunResult.model` for the model id `default`.
- **Compaction.** `summary-started`, `summary` with the text, and `summary-completed` with `failed?`
  and `fallback?` (`delta-types.d.ts:42-53`). The message type says: "from `agent.summarize()` or
  automatic compaction" (`SDK/messages.d.ts:84`). **No field has a token count.** t3code reads the
  context size from the checkpoint at the end of each turn (MO-10).
- **Reconnect.** `local.onConnectionStateChange` gives `reconnecting` with `attempt`, and
  `connected` (`SDK/options.d.ts:199-216`). The stream "stays quiet for the whole retry". Not a
  feature of the list, and useful for a lifecycle line.

### TL-8: tool results by type

Each row: the start is `tool-call-started`, and the result is on `tool-call-completed`. Lines are in
`SDK/vendor/cursor-sdk-shared/tool-call-types.d.ts`. "ran" means that a result of this type is in a
log of the probe.

| Tool kind               | `type`                                            | Arguments                                                  | Result `value`                                                                                                            | Shape                                                                                |
| ----------------------- | ------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Read                    | `read` (169-182)                                  | `path` only                                                | `content`, `totalLines`, `fileSize`                                                                                       | Text. No line numbers and no line range [R, `PROBE/out/sdk-sandbox-tool-mcp.log:9`]. |
| Grep                    | `grep` (96-158)                                   | `pattern`, `path?`, `glob?`, `outputMode?`, context fields | `workspaceResults`: a record from a root to `content` (`matches` with `file`, `lineNumber?`, `line`), `files`, or `count` | Structured, by file [R, `sdk-sandbox-tool-mcp.log:17`].                              |
| Glob                    | `glob` (76-91)                                    | `globPattern`, `targetDirectory?`                          | `files`, `totalFiles`, `clientTruncated`, `ripgrepTruncated`                                                              | Structured [R, `:18`].                                                               |
| List                    | `ls` (226-250)                                    | `path`, `ignore?`                                          | `directoryTreeRoot`: a tree of `absPath`, `childrenDirs`, `childrenFiles`                                                 | Structured.                                                                          |
| Semantic search         | `semSearch` (331-344)                             | `query`, `targetDirectories?`, `explanation?`              | `results`: one string                                                                                                     | Text only.                                                                           |
| Lints                   | `readLints` (277-290)                             | `paths`                                                    | `fileDiagnostics` with `path`, `diagnostics` (severity, range, message)                                                   | Structured.                                                                          |
| Web search              | none                                              | none                                                       | none                                                                                                                      | **No update.** The SDK drops the call.                                               |
| Web fetch               | none                                              | none                                                       | none                                                                                                                      | **No update.** The SDK drops the call.                                               |
| Edit                    | `edit` (187-216)                                  | `path` only                                                | `linesAdded?`, `linesRemoved?`, `diffString?`                                                                             | Structured. The old and new text are not in the arguments.                           |
| Write                   | `write` (39-55)                                   | `path`, `fileText`                                         | `path`, `linesCreated`, `fileSize`, `fileContentAfterWrite?`                                                              | Structured.                                                                          |
| Delete                  | `delete` (60-71)                                  | `path`                                                     | `fileSize`                                                                                                                | Structured.                                                                          |
| Shell                   | `shell` (17-34)                                   | `command`, `workingDirectory?`, `timeout?`                 | `exitCode`, `signal`, `stdout`, `stderr`, `executionTime`                                                                 | Structured [R]. See SH-04.                                                           |
| MCP tool                | `mcp` (300-323)                                   | `providerIdentifier?`, `toolName?`, `args?`                | `content`: items with `text.text` or `image` (`data`, `mimeType?`); `isError`                                             | Structured [R]. See TL-10.                                                           |
| Custom tool             | `mcp`                                             | `providerIdentifier: "custom-user-tools"`                  | As an MCP tool                                                                                                            | Structured [R]. See TL-10.                                                           |
| Image made by the agent | `generateImage` (349-365)                         | `description`, `filePath?`                                 | `filePath`, `imageData`                                                                                                   | Structured.                                                                          |
| Screen                  | `computerUse` (476-500), `recordScreen` (384-397) | `actions`; `mode`                                          | `screenshotPath?`; `path?`                                                                                                | A path to a file.                                                                    |

- **An error result** has `error.message`, and `error.path` for a file tool
  [S, `SDK/977.js`, search for `function RO(`].
- **A file read with line numbers:** the SDK gives the file text and `totalLines`. It gives no start
  line. Cogwork cannot show the line range of a partial read [S].
- **The images that the agent looked at:** `not available`. The result of `read` keeps the output
  only when it is text. For each other output, `content` is an empty string
  [S, `SDK/977.js`, `function RO(`: `content:"content"===e.result.value.output.case?…:""`]. Not run.
- **Tool images:** an MCP result can have `image.data` and `image.mimeType`.
- **`partial-tool-call`** carries the `toolCall` while the model writes the arguments
  (`delta-types.d.ts:32-37`). t3code uses it to show a tool before its start and to stream the plan
  text (`T3/adapter.ts:2444-2495`). The probe drops it and sends the whole arguments in one chunk.
- **How t3code maps the types** (`T3/adapter.ts:1695-1794`): `shell` is a command row; `write`,
  `delete`, `edit`, `generateImage` are a file change row; `read` is a tool row with the name `Read`;
  `glob`, `grep`, `ls`, `readLints`, `semSearch` are a search row with results by file
  (`T3/adapter.ts:542-605`); each other type is a generic tool row.
- **A failed tool.** t3code calls a tool failed when `result.status` is `error`, when a shell exit
  code is not 0, or when an MCP result has `isError` (`T3/adapter.ts:436-447`). The probe marks only
  `result.status: "error"`.
