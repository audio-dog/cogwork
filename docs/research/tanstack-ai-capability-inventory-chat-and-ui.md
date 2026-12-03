# TanStack AI inventory, part 1: chat, structured outputs, transports, client and UI

Date: 2026-12-03. Part of [`tanstack-ai-capability-inventory.md`](./tanstack-ai-capability-inventory.md).
The index gives the labels, the path prefixes (`D/`, `P/`, `E/`), the area codes, and the meaning of
the column "With a coding CLI".

## 1. Chat and streaming (`@tanstack/ai`)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `chat()` stream and cancel | Returns AG-UI chunks. An `abortController` stops the run [D `D/chat/streaming.md`]. | Yes. The abort signal stops the CLI process [S `P/ai-claude-code/src/adapters/text.ts:683`]. | Used: `E/external-harness-runtime.ts:243`, `E/provider-runner.ts:83`. | HI, SS |
| Stream events | AG-UI event types. `threadId` is the conversation, `runId` is one execution. Usage has cache details. TanStack extras are in `metadata.tanstack` [D `D/chat/stream-events.md`, `D/protocol/metadata.md`]. | Yes. Native CLI tools arrive as tool-call parts with results. Claude Code adds the cost [S `P/ai-claude-code/src/stream/translate.ts:36,115`]. Codex gives tokens only [S `P/ai-codex/src/stream/translate.ts:134`]. | Used. Cogwork has its own Effect Schema of the events: `packages/contracts/src/ag-ui.ts`, `E/provider-bridge.ts:12`. | CM, SS |
| `StreamProcessor` | Folds chunks into `UIMessage` parts on a server [D `D/chat/stream-events.md` "Server"]. | Yes. | Not used. Own folds: `E/session-store.ts:125`, `apps/desktop/src/renderer/src/features/run-activity.ts`. | SS, UI |
| Agentic cycle | `agentLoopStrategy`, `maxIterations`, `onShouldContinue`, `loopStopped` control the tool loop [D `D/chat/agentic-cycle.md`]. | No. The CLI owns the loop. Claude Code has `maxTurns` [D `D/adapters/claude-code.md` "Limitations"]. | `maxIterations` in `E/provider-runner.ts:281`, for the provider runner only. | none for a CLI |
| `toolChoice`, `toolExecution`, `repairToolInput` | Force or forbid a tool, run tools one at a time, repair bad input [D `D/tools/tools.md`, `D/tools/server-tools-advanced.md`]. | Part. `toolChoice` only selects the Tools that the adapter bridges. On Claude Code, `'none'` also turns off the built-in tools [S `text.ts:360`]. The other two: no. | Not used. | TO |
| Subagents: `chat({ subagents })` | The parent model starts a named child like a tool. A router can pick the child in code. `limits` bound the tree. A child continues by `sessionId`. The client gets a `subagent` part [D `D/chat/subagents.md`, `D/chat/subagents-advanced.md`]. | Part. `chat()` refuses `subagents` with `outputSchema` [S `P/ai/src/activities/chat/index.ts:6631`]. An agent tool that the CLI calls goes through the bridge and gets no `toolCallId` [S `P/ai-sandbox/src/tool-bridge.ts:204`], so the child has no link to a tool call. Not run. | Not used, for these two reasons: `E/subagent-runner.ts:123`. | TO, WM |
| `defineAgent`, `runAgentStream`, `createSubagentSink`, `SubagentBudget` | Run a child agent from code, with a sink for its pause and usage [D `D/chat/subagents-advanced.md` "Run a child from code"]. | Yes. The child is its own `chat()` call. | Used: `E/subagent-runner.ts:134-166`. | TO, WM |
| Reasoning | One `reasoning` option for each model. Thinking arrives as `ThinkingPart` entries in order with the tool calls [D `D/chat/reasoning.md`, `D/chat/thinking-content.md`]. | Yes. Claude Code gets `--effort`, Codex gets `model_reasoning_effort` [D `D/adapters/claude-code.md`, `D/adapters/codex.md`]. Persistence does not store the reasoning of a CLI run [D `D/sandbox/events.md` "What gets stored"]. | The `chat()` option is not passed (`E/external-harness-runtime.ts:243`). The effort goes in the adapter config: `packages/claude-code/src/harness.ts:385`. | HI, UI |
| Message queue | `useChat` holds a message that the user sends during a reply: `queue`, `drop` or `interrupt`; `fifo` or `batch`; `cancelQueued` [D `D/chat/queueing.md`]. | Part. The queue is in the client memory. `interrupt` stops the run and starts a new one. It is not a steer. | Not used. | CM, UI |
| Activities | `defineActivityType` and `emitActivity` put a typed row (`role: 'activity'`) in the chat. An `activities` store keeps the row [D `D/chat/activities.md`]. | Yes. A bridged Tool gets `emitActivity` [S `tool-bridge.ts:213`]. Built-in rows: `sandbox.status`, `sandbox.approval`. | Not used. Needs `@tanstack/ai` 1.10.0; the pin is 1.0.0. | TO, UI, SS |
| Custom events | `emitCustomEvent` sends a `CUSTOM` chunk. `KnownCustomEvent` types the built-in names [D `D/protocol/custom-events.md`]. | Yes, from a bridged Tool and from middleware [S `tool-bridge.ts:210`]. Persistence does not store them. | Reads `*.session-id` and file events: `packages/contracts/src/ag-ui.ts`. | SS |
| `retry` on a rate limit | `chat()` waits for `retryAfterMs` and calls the model again [D `D/chat/stream-events.md` "Rate limits"]. | No. Only the Anthropic, OpenAI-base and OpenRouter adapters set the wait. | Not used. | none |
| Debug logging | `debug` prints each chunk and step; a `Logger` takes the output [D `D/advanced/debug-logging.md`]. | Yes. The adapters log through it [S `text.ts:652`]. | Sets `debug: false` when secrets exist: `E/external-harness-runtime.ts:256`. | VT |

## 2. Structured outputs (`@tanstack/ai`)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `outputSchema` on a coding-agent turn | The agent works, then the run ends with a typed object in `structured-output.complete` [D `D/structured-outputs/harnesses.md`]. | Part. Claude Code and Codex use a native schema flag. OpenCode, Grok Build and ACP put the schema in the prompt and parse the last text. `partial` stays empty. | Used: `E/external-harness-runtime.ts:251`. | TO, WM |
| Validation | The engine validates the full object before it sends `structured-output.complete`, also on `stream: true` [D `D/structured-outputs/overview.md` "Where validation runs"]. | Not verified in source for the adapters. | Decodes with Effect Schema after the event. | TO |
| Streaming and multi-turn objects | `partial` fills field by field. Each turn keeps its own `structured-output` part [D `D/structured-outputs/streaming.md`, `multi-turn.md`]. | Part. The part exists; no field-by-field stream. | Not used. | UI |
| Schema with tools, approvals, client tools | Tools run first, then the object. An approval pauses the run [D `D/structured-outputs/with-tools.md`]. | No for approvals and client tools [D `D/structured-outputs/harnesses.md` "Approval gates and client tools"]. | Not used. | TO |

## 3. Transports (`@tanstack/ai`, `@tanstack/ai-client`)

All transports are outside the model call. Each one works with a coding CLI.

| Capability | What it does | Cogwork today | Area |
|---|---|---|---|
| SSE, HTTP stream, JSON | `toServerSentEventsResponse` / `fetchServerSentEvents`, `toHttpResponse` / `fetchHttpStream`, `toJsonResponse` / `fetchJson` with polling [D `D/transports/sse.md`, `http-stream.md`, `json.md`]. | Not used. The desktop app talks to the daemon with Effect RPC on a socket: `apps/desktop/src/renderer/src/daemon/protocol.ts`. | SS |
| WebSocket | One socket for many turns: `toWebSocketStream` on Node, `webSocket()` in the client. An `abort` frame stops one turn. The socket resumes with `?runId&offset` [D `D/transports/websockets.md`, `D/resumable-streams/websockets.md`]. | Not used. | SS |
| `stream()`, `rpcStream()`, `fetcher` | Connect `useChat` to a function that returns an `AsyncIterable<StreamChunk>`, with no HTTP. The second argument takes `hydrate` and `joinRun` handlers [D `D/transports/server-functions.md`; S `P/ai-client/src/connection-adapters.ts:3104,3247`]. | Not used. This is the shape that fits an RPC client. | SS, UI |
| Custom transport | `ConnectConnectionAdapter` (one request for each message) or `SubscribeConnectionAdapter` (`subscribe` + `send` on one channel) [D `D/transports/custom.md`]. The server must send `RUN_FINISHED`. | Not used. | SS |
| Request options | `headers`, `body` into `forwardedProps`, data for one message [D `D/transports/request-options.md`]. | Not used. | CM |

## 4. Client and UI (`@tanstack/ai-client`, `@tanstack/ai-react`)

Cogwork has none of these packages in the pnpm catalog [S `pnpm-workspace.yaml:19-29`]. Each row
works with a coding CLI, because the client reads only the stream.

| Capability | What it does | Cogwork today | Area |
|---|---|---|---|
| `ChatClient` | Headless client: messages, queue, interrupts, activities, persistence, reconnect [D `D/api/ai-client.md`]. | Own state: `apps/desktop/src/renderer/src/daemon/atoms.ts`. | UI, CM |
| `useChat` | React hook on `ChatClient`: `messages`, `sendMessage`, `stop`, `queue`, `interrupts`, `subagents`, `partial`/`final`, `isHydrating`, `loadOlderMessages` [D `D/api/ai-react.md`, `D/persistence/client-persistence.md`]. | Not used. | UI |
| `createChatHook`, `createChatUI` (`@tanstack/ai-react/ui`) | Bind chat options to your own components once. Slots: `layout`, `message`, `input`, `queue`, one component for each part type, tool, activity, interrupt, subagent. No default markup [D `D/ui/react.md`]. | Own components: `packages/ui`, `features/run-transcript.ts` (353 lines), `features/run-activity.ts` (511 lines). | UI |
| `TextPart` | Renders streamed markdown with TanStack Markdown. A TanStack Highlight highlighter colors the code [D `D/ui/markdown.md`]. | Uses the same two libraries directly: `apps/desktop/src/renderer/src/components/markdown.tsx`, `packages/ui/src/lib/highlighter.ts`. | UI |
| Chat UI recipes | Five small examples: plain chat, a formatted tool, an approval next to the tool or in a list, a custom question, request context [D `D/ui/recipes/index.md`]. | Not used. | UI |
| `@tanstack/ai-client/ui` | `selectChatUI` and types to build a UI adapter with no React [D `D/ui/custom-adapters.md`]. | Not used. | UI |
| `respondToSandboxApproval` | Answers a `sandbox.approval` row and starts the next run [S `P/ai-client/src/chat-client.ts:3777`]. | Not used. | HI, UI |
| Client persistence | `localStoragePersistence`, `indexedDBPersistence`, or `persistence: true` when the server owns the history [D `D/persistence/client-persistence.md`]. | Not used. | SS |
| Client tools, WebMCP | A tool runs in the browser. WebMCP publishes page tools [D `D/tools/client-tools.md`, `D/tools/webmcp.md`]. | Not used. See part 2. | TO |
| BYOK client store | `defineByok` keeps a provider key in the browser [D `D/advanced/byok.md`]. | Not used. Connections are machine-level. | none |
| Devtools | `@tanstack/react-ai-devtools` shows hooks, runs, tool calls and memory. `devtoolsMiddleware` runs in each `chat()` [D `D/getting-started/devtools.md`]. | `@tanstack/devtools-vite` is installed; the AI panel is not. | VT |
| MCP Apps renderer | `MCPAppResource` shows a `ui://` widget from an MCP tool result [D `D/mcp/apps.md`]. | Not used. | UI |

## 5. What this part gives the later tickets

- **Conversation model.** `threadId` and `runId` are the two ids of the protocol. A thread has many
  runs. A whole tool loop, or a whole CLI turn, is one run [D `D/persistence/id-map.md`].
- **App UI.** The client packages need a stream of `StreamChunk` values and a `RUN_FINISHED` at
  the end of each run. They do not need HTTP [D `D/transports/custom.md`].
- **A CLI turn is one model call.** Thus the queue, the parts, the activities and the transports
  work. The loop options do not.
