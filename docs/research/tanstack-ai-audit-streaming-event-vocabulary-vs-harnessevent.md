## 3. Streaming event vocabulary vs `HarnessEvent`

**The vocabulary is literally AG-UI.** `StreamChunk = AGUIEvent`, built on `@ag-ui/core` event types (`types.d.ts` L6, L1405–1410). Full set:

| Family        | Events                                                                                    | Payload highlights                                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run lifecycle | `RUN_STARTED`, `RUN_FINISHED`, `RUN_ERROR`                                                | `threadId`, `runId`, `finishReason`, `usage` (with cost breakdown), `message`/`code`                                                                                                                    |
| Text          | `TEXT_MESSAGE_START/CONTENT/END`                                                          | `messageId`, `delta`                                                                                                                                                                                    |
| Tools         | `TOOL_CALL_START/ARGS/END`, `TOOL_CALL_RESULT`                                            | `toolCallId`, `toolCallName`, streamed `delta` args, parsed `input`, `result`, output state                                                                                                             |
| Reasoning     | `REASONING_START/END`, `REASONING_MESSAGE_START/CONTENT/END`, `REASONING_ENCRYPTED_VALUE` | reasoning deltas per message                                                                                                                                                                            |
| Steps         | `STEP_STARTED/FINISHED`                                                                   | legacy thinking events, still emitted                                                                                                                                                                   |
| State         | `MESSAGES_SNAPSHOT`, `STATE_SNAPSHOT`, `STATE_DELTA`                                      | full transcript / JSON-Patch app state                                                                                                                                                                  |
| `CUSTOM`      | typed `KnownCustomEvent` union (`types.d.ts` L1300–1305)                                  | `approval-requested`, `tool-input-available`, `sandbox.file`, `sandbox.file.diff`, `file.changed`, `*.session-id`, `structured-output.start/complete`, `code_mode:*`, `skill:registered`, `ui-resource` |

Our `HarnessEvent` (`packages/contracts/src/run.ts` L37–45) flattens each chunk to `{ type, name, text, sessionId, usage, finishReason }`, and `cursor-acp`'s `toEvent` (`packages/cursor-acp/src/harness.ts` L54–61) fills `text` only from `TEXT_MESSAGE_CONTENT` and `name` only from `CUSTOM`/`TOOL_CALL_START`. **What we currently drop that a UI would want:**

- `messageId`/`toolCallId`/`runId`/`threadId` correlation — no way to build per-message or per-tool-call cards from the ledger.
- Tool call arguments, parsed input, and results (`TOOL_CALL_ARGS`/`END`/`RESULT` payloads) — the single biggest UI gap: "what did the agent actually do".
- Reasoning/thinking deltas (both event families).
- `CUSTOM` values other than session id — notably `sandbox.file.diff` (live file diffs during a run) and approval payloads.
- Per-turn `usage` beyond the final one, provider-reported `cost`, `model`, timestamps.

ADR 0006 already anticipates widening the contract ("tool calls, permission asks, richer activity for clients"). The widening maps ~1:1 onto AG-UI, and `HarnessEvent` is AG-UI-shaped precisely because cursor-acp streams these chunks today — the cheapest richer contract is "AG-UI event, serialized, plus our envelope", not a new invention.
