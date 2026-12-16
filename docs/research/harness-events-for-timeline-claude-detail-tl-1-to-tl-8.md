# The Harness events that the timeline needs: Claude, detail for TL-1 to TL-8

Part of [the Claude part](./harness-events-for-timeline-claude.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### How the adapter adds a chunk

The Cogwork adapter owns the loop that gives frames to the translator. The probe has that loop
(`probe:548-603`): it reads each frame, and it gives the translator only the frames that it selects.
So the adapter can make a `CUSTOM` chunk from a frame that the translator drops, and merge the two
streams as the probe merges the stream of the Tool bridge (`probe:618-621`) [S]. The order between
the two streams is the order of arrival [I].

### TL-1: the turn fold

**The start.**

- The `init` frame comes at the start of each turn: "Session metadata the CLI emits at the start of
  each turn, normally ahead of every other message of that turn" (`SDK:6341-6343`) [S]. A second turn
  in one process got a second `init` frame [R, `out/raw-late-steer.log`].
- `command_lifecycle` with `state: "started"` and the uuid of the prompt came immediately before
  `init`. The `queued` frame of the prompt came before `init` too [R, N-wire].
- A `status` frame with `status: "requesting"` and `user_message_uuids` came immediately after `init`
  [R, `out/raw-steer.log`].
- Translator: `RUN_STARTED` with `runId`, `threadId`, `model`, `timestamp` (the local clock)
  (`T/translate.ts:173-184`). It comes before the first frame of any type, thus before `init` when a
  hook frame is first [S].

**The end and the reason.** The CLI "emits exactly one result message per turn" (`SDK:6095-6097`).

| Reason           | Frame fields                                                                                                                                                                                                                                                                                                             | Translator                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Completed        | `subtype: "success"`, `is_error: false`, `result` (the last reply text), `duration_ms`, `num_turns` (`SDK:6100-6220`). `terminal_reason` can be `completed` (`SDK:10293`).                                                                                                                                               | `RUN_FINISHED`, `finishReason: "stop"` (`T/translate.ts:473-482`).                                                                                                                              |
| Stopped          | After `interrupt()`: `subtype: "error_during_execution"`, `is_error: true`, `errors: ["[ede_diagnostic] result_type=user last_content_type=n/a stop_reason=tool_use"]` [R, `out/raw-interrupt-queued.log`]. t3code reads `terminal_reason` `aborted_tools` or `aborted_streaming` as "interrupted" (`T3:5450-5456`) [S]. | `RUN_ERROR` with `code: "error_during_execution"` and the `[ede_diagnostic]` text as the message (`T/translate.ts:493-507`).                                                                    |
| Failed           | An error `subtype` (`error_during_execution`, `error_max_turns`, `error_max_budget_usd`, `error_max_structured_output_retries`, `SDK:6030`) with `errors`. Or `subtype: "success"` with `is_error: true`: "the error text when the turn ended on an API error" (`SDK:6096`).                                             | `RUN_ERROR`, or `RUN_FINISHED` with `length` for `error_max_turns`. A `success` with `is_error: true` gives `RUN_FINISHED` with `stop`: the branch tests only `subtype` (`T/translate.ts:473`). |
| The process ends | No `result`. "A stream that ends with no last `result` is a failed turn" [R, N-proof].                                                                                                                                                                                                                                   | The translator throws again. The probe then emits `RUN_ERROR` (`probe:623-633`).                                                                                                                |

- A stop and a failure give the same chunk: `RUN_ERROR` with the code `error_during_execution`. The
  field that tells them apart, `terminal_reason`, is lost [S]. The value of `terminal_reason` in a
  real stopped turn is not in the logs: they record only that the key is there [R,
  `out/raw-interrupt-queued.log`].
- An assistant message that an interrupt cut has `aborted: true` (`SDK:3776-3779`) [S]. Lost.
- The duration: `duration_ms` and `duration_api_ms` of the `result` (`SDK:6103-6104`) are lost. The
  `timestamp` of `RUN_STARTED` and `RUN_FINISHED` is the local clock, so Cogwork can subtract [S].
- A stop by the person is an action of Cogwork. The `harness.*` layer has that fact, not the Harness.

**The steer point.** A steer with `priority: "next"` during a tool call [R, `out/raw-steer.log`]:

```text
[ 6.9s] command_lifecycle STEER queued
[17.8s] user tool_result
[17.8s] command_lifecycle STEER started
[17.8s] system/status {"status":"requesting", "user_message_uuids":[PROMPT, STEER]}
[19.0s] assistant text:"BRAVO"
[19.2s] command_lifecycle STEER completed
[19.2s] result/success {"num_turns":2, "user_message_uuids":[PROMPT, STEER]}
[19.2s] command_lifecycle PROMPT completed
```

- The point is the `command_lifecycle` frame with `state: "started"` for the uuid of the steer. It
  comes after the tool result and before the next model request [R].
- This steer did not stop the attempt: one turn, one `result` [R]. So "Continued for..." has a native
  point, and "Superseded attempt" has none for a `priority: "next"` steer [I].
- The type has `priority?: 'now' | 'next' | 'later'` (`SDK:6706`), and the `init` frame of 2.1.337
  lists the capability `interrupt_send_now_v1` [R, `out/raw-steer.log`]. What `now` does to the
  attempt was not run.
- A steer that comes after the reply started is a second turn in the same process: a first `result`,
  then `started` for the steer, a second `init`, a second `result` [R, N-wire]. The probe drops the
  first `result`, so the stream has one `RUN_FINISHED` (`probe:576-587`).

**Work and final reply.** No frame marks a message as the final reply. `result.result` has the text of
the final reply (`SDK:6095-6097`, `SDK:6180`) [S]. An `assistant` frame that streams has
`stop_reason: null` (`SDK:3741`). So the final reply is the last text message before `RUN_FINISHED`,
and each item before it is work [I].

### TL-2: stable ids

- Each frame has `uuid` and `session_id` (for example `SDK:3751-3753`). Several `assistant` frames can
  share one `message.id`, one for each content block (`SDK:3741`) [S].
- The client gives the uuid of a user message (`SDKUserMessage.uuid`, `SDK:6769`), and the CLI returns
  it in `command_uuid` and `user_message_uuids` [R, N-wire].
- Translator: `messageId` of the text chunks is `message.id` (`T/translate.ts:341`, `:515`, `:538`).
  `toolCallId` is the `id` of the `tool_use` block. The id of a reasoning message is made by `genId`
  (`T/translate.ts:367`, `:551`). The frame `uuid` is lost [S].
- t3code gives a frame uuid to the SDK option `resumeSessionAt` (`T3:2858`) [S]. Cogwork needs the
  frame `uuid` only if it uses that option.

### TL-4, TL-5, TL-6: reply text

- Markdown: the CLI text has "You can use Github-flavored markdown for formatting, and will be
  rendered in a monospace font using the CommonMark specification." [S, CLI text 2.1.347].
- Deltas: with `includePartialMessages` the CLI sends `stream_event` frames (`SDK:1941-1945`,
  `SDK:5830-5838`). The translator emits `TEXT_MESSAGE_CONTENT` with `delta` and the full `content`
  for each `text_delta` (`T/translate.ts:586-601`). Without the option the text comes as one block
  for each `assistant` frame (`T/translate.ts:339-364`) [S]. The probe sets the option (`probe:513`).
- File reference: the CLI text has "When referencing specific functions or pieces of code include the
  pattern file_path:line_number to allow the user to easily navigate to the source code location."
  [S, CLI text 2.1.347]. No frame carries a file reference of a reply as data [S, the union].
- Web links: the text for the `WebSearch` tool has 'end with a "Sources:" list of the URLs you used
  as markdown links' [S, CLI text 2.1.347].
- This note did not verify that a session of the SDK gets these two instructions. t3code sets
  `systemPrompt: { type: "preset", preset: "claude_code" }` (`T3:2889-2891`) [S]. The probe sets no
  `systemPrompt` option.

### TL-7: lifecycle lines

- **Run interrupted.** See TL-1. The interrupt call returns a receipt:
  `{ still_queued: string[], cancelled?: string[] }` (`SDK:4899-4911`) [S], and it ran [R, N-wire].
  Other causes that the CLI reports: `api_retry` with `attempt`, `max_retries`, `retry_delay_ms`,
  `error` (`SDK:3721-3738`); `model_refusal_fallback` with `original_model` and `fallback_model`
  (`SDK:5764-5797`) [S]. All dropped.
- **Model.** `init.model` (`SDK:6365`) at each turn start. The translator puts it in the `CUSTOM`
  chunk `claude-code.session-id` (`T/translate.ts:669-679`). The real `init` frame had
  `"model":"claude-haiku-5-5"` [R, `out/raw-steer.log`]. Each assistant message also has
  `message.model`. t3code says the CLI answers `setModel` with a replayed `user` frame that starts
  with `<local-command-stdout>` (`T3:4644-4650`) [S]. Not run.
- **Effort.** `init.effort` exists (`SDK:6403-6406`). Its comment says "Present on Remote Control
  bridge init frames" and "absent on hosts that do not publish it". Not verified for the SDK route.
  Cogwork sets the effort, so the line can be a `Cogwork event`.
- **Compaction.** See TC-12.
- **Handoff, fork, created, moved.** Cogwork events. `conversation_reset` (`SDK:5454-5471`) is the
  native frame for `/clear`; it is dropped.

### TL-8: tool results by type

**The call.** With `includePartialMessages` [S]:

1. `content_block_start` with a `tool_use` block (`id`, `name`) gives `TOOL_CALL_START` with
   `toolCallId`, `toolCallName`, `parentMessageId` (`T/translate.ts:565-583`).
2. Each `input_json_delta` gives `TOOL_CALL_ARGS` with `delta` (`T/translate.ts:620-634`).
3. `content_block_stop` gives `TOOL_CALL_END` with the parsed `input` (`T/translate.ts:232-255`).
4. The complete `assistant` frame comes after. The translator does not emit the call again
   (`T/translate.ts:403-404`).

Without the option, the three chunks come together from the `assistant` frame, with the arguments
as one string (`T/translate.ts:287-329`).

**The result.** A `user` frame with a `tool_result` block gives `TOOL_CALL_RESULT` with `toolCallId`
and `content`. `is_error: true` gives `state: "output-error"` (`T/translate.ts:410-435`).

- `content` is the text of the `text` blocks only. Each other block gives an empty string
  (`T/translate.ts:80-88`). A `tool_result` can have image blocks (`API:1959`, `API:797-804`) [S].
  In the real run the result of `ToolSearch` was the empty string [R, `out/tool.log`].
- The same `user` frame has `tool_use_result`: "the tool's full Output object, not the string
  content sent to the model. The shape is per-tool" (`SDK:6702-6705`). The translator does not read
  it [S].
- When the turn ends before a result, the translator makes a result with `{"status":"interrupted"}`
  (`T/translate.ts:186-197`).

| Tool kind     | Tool name and arguments                                                                      | Structured result (`tool_use_result`)                                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| File read     | `Read`: `file_path`, `offset`, `limit`, `pages` (`TOOLS:873-894`)                            | `FileReadOutput`, `type: "text"`: `file.filePath`, `content`, `numLines`, `startLine`, `totalLines` (`TOOLS:209-245`)                              |
| Image view    | No separate tool. `Read` of an image file.                                                   | `type: "image"`: `file.base64`, `file.type` (MIME), `originalSize`, `dimensions` (`TOOLS:246-283`). Also `pdf`, `parts`, `notebook`.               |
| Text search   | `Grep`: `pattern`, `path`, `glob`, `output_mode`, `-n`, `-i`, `head_limit` (`TOOLS:915-976`) | `GrepOutput`: `mode`, `numFiles`, `filenames`, `content` (one string), `numLines`, `numMatches` (`TOOLS:3544-3556`). Hits are not grouped by file. |
| File search   | `Glob`: `pattern`, `path` (`TOOLS:905-914`)                                                  | `GlobOutput`: `filenames`, `numFiles`, `truncated`, `durationMs` (`TOOLS:3514-3543`)                                                               |
| Web search    | `WebSearch`: `query`, `allowed_domains`, `blocked_domains` (`TOOLS:1113-1126`)               | `WebSearchOutput`: `query`, `results` (each `{ tool_use_id, content: [{ title, url }] }` or a string), `durationSeconds` (`TOOLS:3760-3802`)       |
| Web fetch     | `WebFetch`: `url`, `prompt` (`TOOLS:1099-1112`)                                              | `WebFetchOutput`: `url`, `code`, `codeText`, `bytes`, `result`, `durationMs` (`TOOLS:3729-3759`)                                                   |
| File edit     | `Edit`: `file_path`, `old_string`, `new_string`, `replace_all` (`TOOLS:855-872`)             | `FileEditOutput`: `filePath`, `structuredPatch` (hunks), `originalFile`, `gitDiff.patch` (`TOOLS:3414-3465`)                                       |
| File write    | `Write`: `file_path`, `content` (`TOOLS:895-904`)                                            | `FileWriteOutput`: `type` (`create` or `update`), `filePath`, `content`, `structuredPatch`, `originalFile`, `gitDiff` (`TOOLS:3466-3513`)          |
| Shell command | `Bash`: `command`, `description`, `timeout`, `run_in_background` (`TOOLS:805-838`)           | `BashOutput`: `stdout`, `stderr`, `interrupted`, `backgroundTaskId`, `persistedOutputPath`, `gitOperation` (`TOOLS:3277-3386`). See SH-04.         |
| MCP tool      | `mcp__<server>__<tool>`: the input of the tool (`McpInput`, `TOOLS:999`)                     | `McpOutput`: a string, an array of content blocks, or an object (`TOOLS:407-415`). "MCP and dynamic tools carry their own shapes" (`SDK:6703`).    |

- The list of the built-in tool names is `BUILTIN_TOOL_NAMES` (`SDK:216`).
- "Search hits grouped by file" and "a file read with line numbers" need `tool_use_result`, or a parse
  of the text. "Tool images" and "the images that the agent looked at" need the image blocks or
  `FileReadOutput`. The translator gives neither [S].
- An API tool that the model provider runs shows as a `server_tool_use` block and a result block such
  as `web_search_tool_result` in the `assistant` frame (`API:1410-1421`, `API:2565-2573`). t3code
  reads them (`T3:4986-5059`). The translator has no branch for these block types
  (`T/translate.ts:338-407`) [S].
- Upstream candidate: the translator passes `tool_use_result` and the block list of a result. This is
  general for each user of the package [I].
