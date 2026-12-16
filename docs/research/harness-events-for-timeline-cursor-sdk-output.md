# The Harness events that the timeline needs: Cursor, what the SDK sends

Part of [the Cursor part](./harness-events-for-timeline-cursor.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## What the SDK sends

The SDK has four outputs for one run [S].

1. **`SendOptions.onDelta`** gives each `InteractionUpdate` (`SDK/agent.d.ts:72-74`). This is the
   output with the most data. t3code and the probe read it.
2. **`Run.stream()`** gives `SDKMessage` (`SDK/run.d.ts:67`). For a local run, the SDK makes each
   message from an update, and it drops the update types that have no message
   [S, `SDK/index.js`, search for `case"user-message-appended":return{type:"user"`]. So
   `run.stream()` has fewer facts than `onDelta`.
3. **`SendOptions.onStep`** gives a `ConversationStep`: `assistantMessage`, `toolCall`, or
   `thinkingMessage` (`SDK/agent.d.ts:69-71`, `SDK/types/conversation-types.d.ts:22-35`). No reader in
   t3code or in the probe.
4. **`run.wait()`** gives `RunResult` (`SDK/run.d.ts:44-60`): `id`, `status`, `result`, `error`,
   `model`, `durationMs`, `usage`.

Other inputs to the adapter: the answer of `run.steer()`, `run.onDidChangeStatus`
(`SDK/run.d.ts:73`), and `local.onConnectionStateChange` with `connected` and `reconnecting`
(`SDK/options.d.ts:199-216`, `:345-356`).

### The 19 update types of `InteractionUpdate`

Source: `SDK/vendor/cursor-sdk-shared/delta-types.d.ts:126-146`.

| Update type             | Fields (`delta-types.d.ts` lines)                                                                          | Probe                             | t3code reads it       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------- | --------------------- |
| `text-delta`            | `text` (4-7)                                                                                               | translates                        | yes                   |
| `tool-call-started`     | `callId`, `toolCall`, `modelCallId` (8-13)                                                                 | translates                        | yes                   |
| `tool-call-completed`   | `callId`, `toolCall`, `modelCallId` (14-19)                                                                | translates                        | yes                   |
| `user-message-appended` | `userMessage` (28-31): `text`                                                                              | partly: closes the text, no chunk | only to clear a flag  |
| `turn-ended`            | `usage?`: `inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`, `reasoningTokens?` (58-67) | partly: input and output tokens   | yes                   |
| `thinking-delta`        | `text` (20-23)                                                                                             | **drops**                         | yes                   |
| `thinking-completed`    | `thinkingDurationMs` (24-27)                                                                               | **drops**                         | yes, not the duration |
| `partial-tool-call`     | `callId`, `toolCall`, `modelCallId` (32-37)                                                                | **drops**                         | yes                   |
| `tool-call-delta`       | `callId`, `modelCallId`, `taskUpdate` (113-118). The nested stream of a Subagent.                          | **drops**                         | yes                   |
| `shell-tool-call-delta` | `callId`, `modelCallId`, `stream` (`stdout` or `stderr`), `content` (119-125)                              | **drops**                         | yes                   |
| `shell-output-delta`    | `event`, a record (54-57)                                                                                  | **drops**                         | yes                   |
| `summary-started`       | no field (46-48)                                                                                           | **drops**                         | no                    |
| `summary`               | `summary`, the text (42-45)                                                                                | **drops**                         | no                    |
| `summary-completed`     | `failed?`, `fallback?` (49-53)                                                                             | **drops**                         | yes                   |
| `model-call-completed`  | `modelCallId`, `usage` (73-83)                                                                             | **drops**                         | no                    |
| `step-started`          | `stepId` (84-87)                                                                                           | **drops**                         | only to clear a flag  |
| `step-completed`        | `stepId`, `stepDurationMs` (92-96)                                                                         | **drops**                         | yes, to close a text  |
| `tool-requests-listed`  | `callCount` (88-91)                                                                                        | **drops**                         | no                    |
| `token-delta`           | `tokens` (38-41)                                                                                           | **drops**                         | no                    |

The probe translates 3 types, reads 2 types in part, and drops 14 types. The reads of t3code are in
`T3/adapter.ts:2505-2630`.

### The 10 members of `SDKMessage`

Source: `SDK/messages.d.ts:102`. The probe reads none of them, because it does not call
`run.stream()`.

| Message type | Fields (`messages.d.ts` lines)                                                                          | Made from                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `assistant`  | `message.content`: `text` or `tool_use` blocks (25-33)                                                  | `text-delta`: one message for each delta                                                            |
| `thinking`   | `text`, `thinking_duration_ms?` (57-63)                                                                 | `thinking-delta`, and `thinking-completed` with an empty text                                       |
| `tool_call`  | `call_id`, `name`, `status` (`running`, `completed`, `error`), `args?`, `result?`, `truncated?` (43-56) | `tool-call-started`, `partial-tool-call`, `tool-call-completed`                                     |
| `user`       | `message.content` (34-42)                                                                               | `user-message-appended`                                                                             |
| `summary`    | `status` (`running`, `completed`, `error`), `fallback?` (84-93)                                         | `summary-started`, `summary-completed`                                                              |
| `usage`      | `usage: TokenUsage` (95-101)                                                                            | `turn-ended`                                                                                        |
| `status`     | `status` (`CREATING`, `RUNNING`, `FINISHED`, `ERROR`, `CANCELLED`, `EXPIRED`), `message?` (64-70)       | The run state                                                                                       |
| `request`    | `request_id` (71-76)                                                                                    | The start of a run. The local code does not send it live (`emitLive:!1`).                           |
| `system`     | `subtype?: "init"`, `model?`, `tools?` (17-24)                                                          | Not found in the local run code of `SDK/index.js` (no text `"init"`). Probably cloud runs only [I]. |
| `task`       | `status?`, `text?` (77-83)                                                                              | Not found in the local run code. Probably cloud runs only [I].                                      |

`run.stream()` has no message for `tool-call-delta`, `shell-tool-call-delta`, `shell-output-delta`,
`summary` (the text), `model-call-completed`, `step-*`, `token-delta` and `tool-requests-listed`.

### The 17 tool call types, and the tools that the SDK hides

`toolCall` in an update is one member of `ToolCall` (`tool-call-types.d.ts:579-597`): `shell`,
`write`, `delete`, `glob`, `grep`, `read`, `edit`, `ls`, `readLints`, `mcp`, `generateImage`,
`recordScreen`, `computerUse`, `semSearch`, `createPlan`, `updateTodos`, `task`. Each one has `type`,
`args`, and `result?`. A result is `{ status: "success", value }` or `{ status: "error", error }`
(`:6-15`).

**The SDK makes no update for many tools of the Cursor agent** [S, `SDK/977.js`, search for
`case"readTodosToolCall":case"webSearchToolCall"`; the same text is in 1.6.0, `187.js`]. The code
that changes a tool call of the service into a `ToolCall` returns `null` for these, and then the SDK
sends no `tool-call-started` and no `tool-call-completed`:

- `webSearchToolCall` and `webFetchToolCall`: **web search and web fetch**.
- `readTodosToolCall`, `awaitToolCall`, `askQuestionToolCall`, `writeShellStdinToolCall`,
  `applyAgentDiffToolCall`, `listMcpResourcesToolCall`, `readMcpResourceToolCall`.
- `createGoalToolCall` and `updateGoalToolCall`.
- About 40 more, for example `sendToUserToolCall`, `sendToAgentToolCall`, `createAgentToolCall`,
  `generateVideoToolCall`. (`sendToUserToolCall` is a tool of Cursor. It is not the Cogwork Tool
  `send_to_user`.)

The same code drops these messages of the service, with no update [S, `SDK/977.js`, search for
`case"contextInjectionState":case"routedModel"`]: `routedModel`, `contextInjectionState`,
`thinkingNote`, `activeBranchChange`, `postRequestPrompt`, `feedbackRequest`, `responseComparison`,
`heartbeat`.
