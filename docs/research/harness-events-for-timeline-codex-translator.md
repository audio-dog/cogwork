# The Harness events that the timeline needs: Codex, what the translator reads

Part of [the Codex part](./harness-events-for-timeline-codex.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## What the translator reads

### The path

1. The app-server sends a notification. The map makes a `codex exec` event from it
   [S, `PR:186-242` for an item, `PR:719-784` for a notification].
2. The translator reads 8 event types and 8 item types, and no other [S, `TY:23-66`]:
   - events: `thread.started`, `turn.started`, `turn.completed`, `turn.failed`, `item.started`,
     `item.updated`, `item.completed`, `error`;
   - items: `agent_message`, `reasoning`, `command_execution`, `file_change`, `mcp_tool_call`,
     `web_search`, `todo_list`, `error`.
3. The translator makes these chunks [S]:

| `codex exec` input                                                  | AG-UI chunks                                                                                                                | Source                                   |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `thread.started`                                                    | `RUN_STARTED`, and `CUSTOM` with the name `codex.session-id`                                                                | `TR:410-421`                             |
| `agent_message` in `item.started`, `item.updated`, `item.completed` | `TEXT_MESSAGE_START`, `TEXT_MESSAGE_CONTENT` (the new part of the text), `TEXT_MESSAGE_END`. The `messageId` is the item id | `TR:250-301`, `TR:427-429`, `TR:352-353` |
| `reasoning` in `item.completed`                                     | `REASONING_START`, `REASONING_MESSAGE_START`, one `REASONING_MESSAGE_CONTENT`, `REASONING_MESSAGE_END`, `REASONING_END`     | `TR:354-387`                             |
| A tool item in `item.started`                                       | `TOOL_CALL_START`, `TOOL_CALL_ARGS`, `TOOL_CALL_END`. The `toolCallId` is the item id                                       | `TR:215-245`, `TR:430-431`               |
| A tool item in `item.completed`                                     | `TOOL_CALL_RESULT` with one JSON text                                                                                       | `TR:388-400`                             |
| `turn.completed`                                                    | `RUN_FINISHED` with `finishReason: 'stop'` and `usage`                                                                      | `TR:435-449`                             |
| `turn.failed`, `error`                                              | `RUN_ERROR` with `message` only                                                                                             | `TR:450-463`                             |
| `turn.started`; `item.updated` of a tool; an `error` item           | Nothing. "item.updated for tools (streaming command output, todo ticks) is dropped on purpose"                              | `TR:464-465`, `TR:402-403`               |
| A tool call with no result when the turn ends                       | `TOOL_CALL_RESULT` with `{"status":"interrupted"}`                                                                          | `TR:201-213`, `TR:438`                   |

4. `codex exec` has one item type that the translator does not read: `collab_tool_call`
   [S, `CX/exec/src/exec_events.rs:124`, `TY:23-56`].

### The `ThreadItem` variants of the app-server

An item comes in `item/started` and in `item/completed`. Each notification has `threadId`,
`turnId`, and a time (`startedAtMs` or `completedAtMs`) [S, `P/v2/item.rs:1434-1444`,
`P/v2/item.rs:1531-1544`]. The 19 variants are in `P/v2/item.rs:322-523`, and the schema of
0.178.0 has the same 19 [R schema].

| Variant                                                  | Can the translator make an event, through the map?                                                                                           | What the timeline loses                                                                                                |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `userMessage` (`:325`)                                   | No place. The probe reads `clientId` itself and gives the translator nothing [S, `PR:747-756`]                                               | The point where Codex took a message or a steer                                                                        |
| `hookPrompt` (`:332`)                                    | No place                                                                                                                                     | The text that a hook added                                                                                             |
| `agentMessage` (`:338`)                                  | Partly: the text [S, `PR:190-191`]                                                                                                           | `phase`, `delivery`, `questions`, `memoryCitation`, `moderation`                                                       |
| `functionCallOutput` (`:354`)                            | No place                                                                                                                                     | An output that a hook wrote                                                                                            |
| `plan` (`:364`, "EXPERIMENTAL" in the comment)           | No place: `codex exec` has no such item                                                                                                      | The proposed plan                                                                                                      |
| `reasoning` (`:370`)                                     | Partly: one block at the end. The map joins `summary` and `content` with a newline [S, `PR:192-197`]                                         | The stream, and the parts of the summary                                                                               |
| `commandExecution` (`:379`)                              | Partly: `command`, `aggregatedOutput`, `exitCode`, `status` [S, `PR:198-208`, `TR:61-62`, `TR:79-87`]                                        | `cwd`, `commandActions`, `processId`, `source`, `durationMs`. The map turns `declined` into `failed` [S, `PR:187-188`] |
| `fileChange` (`:418`)                                    | Partly: `path` and the kind of each change [S, `PR:209-218`, `TR:109-113`]                                                                   | The `diff` of each change, and `move_path`                                                                             |
| `mcpToolCall` (`:425`)                                   | Yes for text: the name, `arguments`, the text of `result.content`, or `structuredContent`, or `error.message` [S, `PR:219-236`, `TR:88-108`] | A content block that is not text (an image) [S, `TR:91-93`]; `durationMs`; `_meta`                                     |
| `dynamicToolCall` (`:450`)                               | No place                                                                                                                                     | The call of a tool that the client gives to Codex                                                                      |
| `collabAgentToolCall` (`:464`)                           | No place                                                                                                                                     | The Subagent calls                                                                                                     |
| `subAgentActivity` (`:487`)                              | No place                                                                                                                                     | The start and the end of a Subagent                                                                                    |
| `webSearch` (`:497`)                                     | Partly: `query`. The result is the fixed text `{"status":"completed"}` [S, `PR:237-238`, `TR:114-118`]                                       | `action` and `results`                                                                                                 |
| `imageView` (`:500`)                                     | No place                                                                                                                                     | The image that the agent looked at                                                                                     |
| `sleep` (`:504`)                                         | No place                                                                                                                                     | A wait of the agent                                                                                                    |
| `imageGeneration` (`:505`)                               | No place                                                                                                                                     | An image that the agent made                                                                                           |
| `enteredReviewMode`, `exitedReviewMode` (`:508`, `:514`) | No place                                                                                                                                     | The review mode                                                                                                        |
| `contextCompaction` (`:520`)                             | No place                                                                                                                                     | The compaction                                                                                                         |
