## 9. Events

**The wire protocol is AG-UI, not a TanStack format.**

> "The events TanStack AI streams between server and client are AG-UI events, imported directly
> from `@ag-ui/core` — not a bespoke format with AG-UI bolted on."
> — [comparison/vercel-ai-sdk](https://tanstack.com/ai/latest/docs/comparison/vercel-ai-sdk)

The union is `StreamChunk`; the default return type of `chat()` is `ChatStream`, defined as
`AsyncIterable<Exclude<StreamChunk, CustomEvent> | KnownCustomEvent>` so `CUSTOM` events narrow on
a plain `if` ([protocol/custom-events](https://tanstack.com/ai/latest/docs/protocol/custom-events)).
"TanStack extras live under `metadata.tanstack`"
([chat/streaming](https://tanstack.com/ai/latest/docs/chat/streaming)) — e.g. `finishReason` is
`metadata.tanstack.finishReason`.

Event families: `RUN_STARTED` / `RUN_FINISHED` / `RUN_ERROR`; `TEXT_MESSAGE_START` / `CONTENT` /
`END`; `TOOL_CALL_START` / `ARGS` / `END` (+ `TOOL_CALL_RESULT`); `REASONING_*` and
`REASONING_ENCRYPTED_VALUE`; `STEP_STARTED` / `STEP_FINISHED` ("`stepName` only"); `MESSAGES_SNAPSHOT`
/ `STATE_SNAPSHOT` / `STATE_DELTA`; `CUSTOM`.

`KnownCustomEvent` members ([protocol/custom-events](https://tanstack.com/ai/latest/docs/protocol/custom-events)):
`sandbox.file`, `sandbox.file.diff`, `file.changed`, `` `${string}.session-id` ``,
`code_mode:execution_started`, `code_mode:console`, `code_mode:external_call` /
`external_result` / `external_error`, `code_mode:snippet_call` / `snippet_result` /
`snippet_error`, `snippet:registered`, `structured-output.start`, `structured-output.complete`,
`approval-requested`, `tool-input-available`, `ui-resource`. App events go through
`emitCustomEvent(name, value)` from the tool execution context and are "intentionally absent" from
`KnownCustomEvent` — read those by annotating the stream as the wider `StreamChunk`.

A caveat the docs state plainly: "SSE and HTTP `TOOL_CALL_END` does not carry parsed `input`.
In-process `chat()` still has `input`."
