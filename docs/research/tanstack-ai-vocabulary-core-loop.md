## 1. Core loop

**Entry point: `chat(options)`.** Returns an async iterable of `StreamChunk` (typed as
`ChatStream`). Sibling activity entry points are `summarize()`, `generateImage()`,
`generateVideo()`, `generateSpeech()`, `generateTranscription()`, `generateAudio()`,
`realtimeToken()` — one per **activity**, which is the word the docs use for this axis: "Every AI
activity — chat, summarization, image generation, speech, transcription, video — is a separate
import" ([comparison/vercel-ai-sdk](https://tanstack.com/ai/latest/docs/comparison/vercel-ai-sdk)).

Option keys ([api/ai](https://tanstack.com/ai/latest/docs/api/ai)):

| Key                                     | Notes                                                                                  |
| --------------------------------------- | -------------------------------------------------------------------------------------- |
| `adapter`                               | e.g. `openaiText('gpt-5.2')`. Required.                                                |
| `messages`                              | mixed `UIMessage \| ModelMessage` array                                                |
| `tools?`                                | array of tools                                                                         |
| `context?`                              | "Typed runtime context passed to server tools and middleware"                          |
| `systemPrompts?`                        | `string[]`                                                                             |
| `agentLoopStrategy?`                    | default `maxIterations(5)`                                                             |
| `middleware?`                           | array of chat middleware                                                               |
| `abortController?`                      |                                                                                        |
| `modelOptions?`                         | provider-native options; **renamed from `providerOptions`**; sampling params live here |
| `threadId?` / `runId?` / `parentRunId?` | AG-UI ids                                                                              |
| `outputSchema?`                         | structured output (§8)                                                                 |
| `mcp?`                                  | `{ clients, connection, lazyTools, onDiscoveryError }` (§3)                            |
| `interrupts?`                           | registry of `defineInterrupt()` definitions (§7)                                       |
| `resume?`                               | resumable-stream continuation                                                          |
| `stream?`                               | `true` for the streaming structured-output path                                        |

**The loop itself is "the agentic cycle."** Page title
[chat/agentic-cycle](https://tanstack.com/ai/latest/docs/chat/agentic-cycle); the page also says
"agent loop" and counts **iterations**, defined as _model turns_, not tool calls. Loop control is
`agentLoopStrategy`, "a function that receives `{ iterationCount, finishReason, messages,
toolCallCount, lastTurnToolCallCount }` and returns `true` to allow another iteration". Built-ins:
`maxIterations`, `untilFinishReason`, `combineStrategies`.

**No `maxToolCalls` strategy on `main`.** "There is no built-in `maxToolCalls` strategy. Cap tools
with middleware" — `onBeforeToolCall` for a per-turn cap, `onShouldContinue` for a cumulative
budget. The recipe function in the docs is labelled "App-owned policy — not a library export."
(Installed 0.42 _did_ export `maxToolCalls`; see the version caveat in
`docs/research/tanstack-ai-audit.md`.)

**Threads and runs** are the framing nouns for a stream, and they come from AG-UI, not TanStack:
"A **thread** (`threadId`) is the conversation … A **run** (`runId`) is one execution inside it"
([chat/streaming#threads-and-runs](https://tanstack.com/ai/latest/docs/chat/streaming)). One
agentic cycle, however many iterations, is one run.
