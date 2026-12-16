# The Harness events that the timeline needs: Codex, detail for TL-1 to TL-8

Part of [the Codex part](./harness-events-for-timeline-codex.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### TL-1: the fold of a turn

- **The start.** `turn/started` has `threadId` and `turn` [S, `P/v2/turn.rs:607-610`]. A turn has
  `id`, `status`, `error`, `startedAt`, `completedAt`, `durationMs`
  [S, `P/v2/thread_data.rs:401-425`]. The response of `turn/start` has the same turn id [R log].
- **The end.** `turn/completed` has the same shape [S, `P/v2/turn.rs:624-627`]. `turn.status` is
  `completed`, `interrupted`, `failed` or `inProgress` [S, `P/v2/turn.rs:34-39`]. A log has
  `"status":"interrupted","error":null,...,"durationMs":3029`
  [R log, `LOG/cogwork-turn-cancel.log`].
  `turn.items` of `turn/completed` has only the last agent message, or nothing
  [S, `AS/bespoke_event_handling.rs:1375-1378`], [R log].
- **The end reason.** The status `failed` comes when the turn had an error that changes the turn
  status [S, `AS/bespoke_event_handling.rs:1545-1548`]. The status `interrupted` has no reason: the
  core has four reasons (`Interrupted`, `Replaced`, `ReviewEnded`, `BudgetLimited`)
  [S, `CX/protocol/src/protocol.rs:4762-4767`], and the app-server sends none of them
  [S, `AS/bespoke_event_handling.rs:1567-1591`]. The answer `cancel` to an approval also gives
  `interrupted` [R log, the same log].
- **The phase.** `agentMessage.phase` is `commentary`, `partial_answer`, `final_answer` or null
  [S, `P/v2/item.rs:344`, `CX/protocol/src/models.rs:1057-1068`]. `item/started` has the phase
  before the text comes: `{"type":"agentMessage",...,"text":"","phase":"commentary"}`
  [R log, `LOG/cogwork-session-background.log`]. "Providers do not emit this consistently, so
  callers must treat `None` as phase unknown" [S, `CX/protocol/src/models.rs:1055-1056`]. t3code
  reads a null phase as a final answer [S, `T3:6233`, `T3:6664`].
- **The steer point.** Codex writes `item/started` and `item/completed` for a `userMessage` with
  the `clientId` of the steer, at the point where it takes the steer. In a log it comes after the
  `item/completed` of the command and before the next agent message
  [R log, `LOG/cogwork-turn-steer.log`]. The work after that item is the work "after the steer".
- **The translator.** `RUN_FINISHED` has always `finishReason: 'stop'` [S, `TR:441-449`]. For
  `interrupted` the probe sends `turn.failed` (a `RUN_ERROR`), or it closes the stream with no end
  event after an abort [S, `PR:704-712`, `PR:801-822`]. The chunks have the time of the adapter
  (`timestamp: now()`), not `durationMs` [S, `TR:180`].
- **Cogwork must add.** One `CUSTOM` chunk at the end of a turn with the turn id, the native
  status, `durationMs` and the error. The phase of each agent message, on a `CUSTOM` chunk or on
  the text message. The steer point: see TL-9. "Stopped by the person" is a `Cogwork event`: the
  adapter knows that it sent `turn/interrupt`. "Superseded attempt" is a `Cogwork event` also: a
  steer of Codex joins the same turn [R, the earlier note], so Codex has no attempt that a steer
  stopped. A review turn and a compact turn refuse a steer (`activeTurnNotSteerable`)
  [S, `P/v2/shared.rs:123-129`]. The queue of the steers of a session is in the `harness.*`
  layer, not in Codex.

### TL-2: stable ids

- A thread id and a turn id are UUIDv7 [S, `P/v2/thread_data.rs:206`, `P/v2/thread_data.rs:402`].
  Each item has an `id` [S, `P/v2/item.rs:544-567`]. In the logs an agent message has an id
  `msg_...`, a tool item has an id `call_...`, and a user message has a UUID [R log].
- "Live notifications and turn history return the same `ThreadItem`"
  [S, `CX/app-server/README.md:915`]. The requests for history are `thread/turns/list` and
  `thread/items/list` [S, `P/common.rs:943-949`].
- The translator uses the item id as `messageId` and `toolCallId`, and sends the thread id as
  `codex.session-id`. The `runId` of its chunks is the id of the caller, not the turn id of Codex
  [S, `TR:190-198`].

### TL-4, TL-5, TL-6: the reply text

- The text comes as deltas in `item/agentMessage/delta` (`threadId`, `turnId`, `itemId`, `delta`)
  [S, `P/v2/item.rs:1576-1581`], and complete in `agentMessage.text`. 839 deltas are in 87 logs
  [R log]. The translator makes `TEXT_MESSAGE_CONTENT` from each one, through the map.
- The default instructions of Codex tell the model to write "plain text that will later be styled
  by the CLI", with `**` headers, `-` bullets and backticks
  [S, `CX/protocol/src/prompts/base_instructions/default.md:195-217`]. This is Markdown text. The
  instructions give no form for a callout or for a section that collapses.
- **The file reference.** "Use inline code to make file paths clickable." The path is absolute,
  relative to the workspace, with an `a/` or `b/` prefix, or a bare file name. The line is
  `:line[:column]` or `#Lline[Ccolumn]`. No range of lines, and no `file://` URI. Examples:
  `src/app.ts:42`, `b/server/index.js#L10` [S, `default.md:219-227`]. A web source is a Markdown
  link [S, `CX/ext/web-search/web_run_description.md:57-60`].
- The model catalog can give other instructions for a model. See "Not answered".

### TL-7: lifecycle lines

- **Interrupt.** See TL-1: `status: "interrupted"`, an optional `turn.error`, and no reason. The
  reason is a `Cogwork event`.
- **The model in use.** Three facts carry it:
  - the response of `thread/start` and `thread/resume` has `model` [S, `PR:899-909`], [R log];
  - `thread/settings/updated` (exp) has `threadSettings.model` and `threadSettings.effort`
    [S, `P/v2/thread.rs:323-359`]. It came in 3 logs, each of a Plan mode case [R log];
  - `model/rerouted` has `fromModel`, `toModel` and `reason` [S, `P/v2/model.rs:232-238`]. The only
    reason is `highRiskCyberActivity` [S, `P/v2/model.rs:18-22`], [R schema]. So it is not a
    general confirmation of the model. t3code keeps the new model of the turn from it
    [S, `T3:5774-5779`].
- **Compaction.** The item `contextCompaction` has only `id` [S, `P/v2/item.rs:520-522`]. It comes
  in `item/started` and `item/completed` [S, `CORE/compact.rs:279-284`, `CORE/compact.rs:475`].
  No field has a token count. The notification `thread/compacted` is deprecated and has only
  `threadId` and `turnId` [S, `P/v2/thread.rs:2449-2456`]. The token counts "before" and "after"
  are the values of `thread/tokenUsage/updated` before and after the item [I].
- **Handoff, fork, created, moved** are Cogwork events. Codex has `thread/fork` and
  `forkedFromId` on a thread [S, `P/v2/thread_data.rs:220`], but the line in the timeline is about
  a Cogwork thread.

### TL-8: tool results by type

| Item kind          | Start, with the arguments                                                                                                                                                        | Result                                                                                                                                             | Shape of the result                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `commandExecution` | `item/started`: `command`, `cwd`, `commandActions[]`, `processId`, `source`, `status: "inProgress"`                                                                              | `item/completed`: `aggregatedOutput`, `exitCode`, `durationMs`, `status` (`completed`, `failed`, `declined`)                                       | Text only                                                     |
| `fileChange`       | `item/started`: `changes[]` with `path`, `kind` (`add`, `delete`, `update` with `move_path`), `diff`. `item/fileChange/patchUpdated` (`itemId`, `changes`) while the patch comes | `item/completed`: `changes[]`, `status` (`completed`, `failed`, `declined`)                                                                        | Structured                                                    |
| `webSearch`        | `item/started`: `query`, `action`                                                                                                                                                | `item/completed`: `action` (`search` with `query` and `queries`, `openPage` with `url`, `findInPage` with `url` and `pattern`, `other`), `results` | Structured. `results` is a list of JSON values with no schema |
| `imageView`        | `item/started` and `item/completed` come together: `id`, `path`                                                                                                                  | The same item                                                                                                                                      | A local path                                                  |
| `imageGeneration`  | `item/started`: `status`, `revisedPrompt`                                                                                                                                        | `item/completed`: `savedPath`, the image as `fileId` or as inline `result`, `failure`, `inputImages`                                               | Structured                                                    |
| `mcpToolCall`      | `item/started`: `server`, `tool`, `arguments`, `status: "inProgress"`                                                                                                            | `item/completed`: `result` (`content[]`, `structuredContent`, `_meta`), `error.message`, `durationMs`, `status`                                    | The content blocks of MCP: text, image, and others            |
| `dynamicToolCall`  | `item/started`: `namespace`, `tool`, `arguments`. Then the server request `item/tool/call` to the client                                                                         | `item/completed`: `contentItems[]` (`inputText`, `inputImage`, `inputAudio`), `success`, `durationMs`                                              | Structured                                                    |

Sources [S]: `P/v2/item.rs:379-461` and `:497-505`, `P/v2/item.rs:1237-1251` (a change),
`P/v2/item.rs:1667-1672` (`patchUpdated`), `CX/ext/items/src/web_search.rs:13-46`,
`CX/ext/items/src/image_generation.rs:42-94`, `P/v2/mcp.rs:256-274`, `P/v2/item.rs:1807-1841`,
`CORE/tools/handlers/view_image.rs:212-217`. Each field is in the schema of 0.178.0 [R schema].

- **A file read and a search.** Codex has no item for them. The agent runs a shell command, and
  `commandActions` says what the command does: `read` (`command`, `name`, `path`), `listFiles`
  (`command`, `path`), `search` (`command`, `query`, `path`), `unknown` (`command`)
  [S, `P/v2/item.rs:135-152`]. "A best-effort parsing of the command" [S, `P/v2/item.rs:404-406`].
  The result is the text of `aggregatedOutput`. So line numbers and search hits by file are not
  data of Codex: Cogwork must find them in the output text of `cat`, `sed`, `rg` and others [I].
  The agent of the earlier runs had no tool that reads or edits a file: its tools were
  `exec_command`, `write_stdin`, `request_user_input`, the MCP tools and the collaboration tools
  [R, the earlier note, "Not run"]. t3code does not read `commandActions` [S, no match in `T3:`].
- **The translator** gives `{command}` and `{aggregated_output, exit_code, status}` for a command,
  `{changes: [{path, kind}]}` for a file change, `{query}` and a fixed result for a web search, and
  the text blocks of an MCP result [S, `TR:59-122`]. It has no place for `imageView`,
  `imageGeneration` and `dynamicToolCall`.
- **Cogwork must add.** The adapter emits the `TOOL_CALL_*` chunks itself, with the full item as
  the arguments and the result, or a `CUSTOM` chunk beside them. A possible `upstream` change for
  two losses: the `web_search` item of `codex exec` has `action` and `results`
  [S, `CX/exec/src/exec_events.rs:298-306`], and the translator drops an MCP content block that is
  not text. This does not help the `diff`, the `cwd` and the images: `codex exec` does not have
  them [S, `CX/exec/src/exec_events.rs:161-173`].
