# The Harness events that the timeline needs: Cursor, the translator question

Part of [the Cursor part](./harness-events-for-timeline-cursor.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## The translator question

**1. Is there a TanStack AI translator for `@cursor/sdk` messages? No.** [S]

- A search for `@cursor/sdk` and `cursor-sdk` in each `@tanstack+ai-*` package below
  `/Users/taylorsteele/sites/cogwork/node_modules/.pnpm` gives no match.
- The same search in `/Users/taylorsteele/sites/ai/packages` and its `docs` gives no match. No
  package there has `cursor` in its name.
- In `/Users/taylorsteele/sites/ai.worktrees/live-turn-cogwork-1519/packages`, each match is in
  `ai-acp/prototype-live-turn/cursor/`. That folder is the probe. It is not a package source.

So the column "Probe adapter" of the table is the only translation code that exists.

**2. What does the probe adapter make?** [S, `PROBE/cursor-child-adapter.mjs:407-617`; the same
code is in `PROBE/cursor-probe-adapter.mjs:341-576`]

The probe reads the updates of `SendOptions.onDelta`, and the result of `run.wait()`. It does not read
`run.stream()`. The child program sends each update to the adapter as the notice `delta`, and the
result as the notice `runDone` [S, `PROBE/cursor-sdk-child.mjs:146-164`].

| SDK input                                    | AG-UI chunks that the probe makes                                                                                                                                            |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The start of `chatStream`                    | `RUN_STARTED`. The adapter makes it before the SDK call.                                                                                                                     |
| `text-delta`                                 | `TEXT_MESSAGE_START` (for the first delta), `TEXT_MESSAGE_CONTENT`.                                                                                                          |
| `tool-call-started`                          | `TEXT_MESSAGE_END` for the open text. Then `TOOL_CALL_START` with `toolCallName: toolCall.type`, one `TOOL_CALL_ARGS` with the JSON of `toolCall.args`, and `TOOL_CALL_END`. |
| `tool-call-completed`                        | `TOOL_CALL_RESULT` with `content: JSON.stringify(toolCall.result)`. `state: "output-error"` when `result.status` is `"error"`.                                               |
| `user-message-appended`                      | `TEXT_MESSAGE_END` for the open text. A line in the log of the probe. No chunk for the fact.                                                                                 |
| `turn-ended`                                 | No chunk. The probe adds `usage.inputTokens` and `usage.outputTokens` for `RUN_FINISHED`. It drops the cache and reasoning counts.                                           |
| `RunResult.status: "finished"`               | `RUN_FINISHED` with `finishReason: "stop"` and `usage`. When no `text-delta` came, the probe makes the text from `RunResult.result`.                                         |
| `RunResult.status: "cancelled"` or `"error"` | `RUN_ERROR` with `message` and `code`. The code is `RunResult.error.code`, or the status (`cancelled`, `error`).                                                             |
| A tool call with no result at the end        | `TOOL_CALL_RESULT` with `{"status":"interrupted"}`.                                                                                                                          |
| The end of the child before `runDone`        | `RUN_ERROR`.                                                                                                                                                                 |
| Each other update type                       | Dropped (`default: break`).                                                                                                                                                  |

The probe makes no `REASONING_*` chunk and no `CUSTOM` chunk.

**3. For reference: what `translate.ts` of `@tanstack/ai-acp` does** [S]

| ACP input                        | AG-UI chunks                                                                                                                                                                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `agent_message_chunk`, text      | `TEXT_MESSAGE_START`, `TEXT_MESSAGE_CONTENT` (`ACP/translate.ts:305-343`).                                                                                                                                                    |
| `agent_message_chunk`, not text  | A `CUSTOM` chunk, only when the app names `contentEvent` (`:307-321`).                                                                                                                                                        |
| `agent_thought_chunk`            | `REASONING_START`, `REASONING_MESSAGE_START`, `REASONING_MESSAGE_CONTENT` (`:344-371`).                                                                                                                                       |
| `tool_call`, `tool_call_update`  | `TOOL_CALL_START`, `TOOL_CALL_ARGS`, `TOOL_CALL_END`, `TOOL_CALL_RESULT` (`:372-394`). The name is the name of a bridged tool, or `kind` (`:54-62`). The result is `rawOutput`, or the text of the content blocks (`:64-88`). |
| `usage_update`                   | No chunk. It keeps `cost` for the end of the run (`:303-304`, `:430-442`).                                                                                                                                                    |
| `plan`                           | A `CUSTOM` chunk with `{ entries }`, only when the app names `planEvent` (`:395-406`).                                                                                                                                        |
| The session id                   | A `CUSTOM` chunk (`:413-421`).                                                                                                                                                                                                |
| The end, `stopReason: "refusal"` | `RUN_ERROR` (`:443-454`).                                                                                                                                                                                                     |
| The end, each other stop reason  | `RUN_FINISHED`. A cancel is a `RUN_FINISHED` (`:455-469`).                                                                                                                                                                    |

The earlier inventory is correct: five updates and a `CUSTOM` chunk of `plan`. Two additions: the
`CUSTOM` chunk for content that is not text, and `usage_update` gives the cost only.

**What the move changes.**

- **Cogwork loses the translator.** On ACP, TanStack AI owns each row above. On the SDK, Cogwork
  owns each row.
- **Cogwork loses two things that the ACP translator has and the probe does not have:** the reasoning
  chunks, and the name of a bridged tool on a tool call (the probe gives the name `mcp`).
- **Cogwork gains data that ACP does not carry:** a result with a structure for each tool type, the
  steer answer, the token usage of each turn and each model call, the output of a command while it
  runs, the nested stream of a Subagent, the todo list, the plan text, the summary events, and the
  duration of a thinking block. Each one needs code in the adapter. See the table.
