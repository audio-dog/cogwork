## 7. Middleware, persistence, interrupts

**Middleware is the app-level lifecycle layer** on `chat()`, contrasted in the comparison table
with Vercel's model-level `wrapLanguageModel()`: "App-level lifecycle hooks (config, iterations,
chunks, tool calls, usage, errors)."

Hooks ([advanced/middleware](https://tanstack.com/ai/latest/docs/advanced/middleware)): `setup`,
`onConfig`, `onStructuredOutputConfig`, `onStart`, `onIteration`, `onChunk`, `onBeforeToolCall`,
`onAfterToolCall`, `onToolPhaseComplete`, `onShouldContinue`, `onUsage`, `onInterruptBoundary`,
`onInterruptResolution`, `onFinish` / `onAbort` / `onError` ("exactly one" of the last three).

**`onConfig` specifically** is "Called once during `init` (startup) and once per iteration during
`beforeModel` (before each model call)," returning "a **partial** config object" that is
shallow-merged. Transformable fields: `messages`, `systemPrompts`, `tools`, `metadata`,
`modelOptions`. Composition is **piped** for `onConfig` / `onStructuredOutputConfig` / `onChunk`,
**first-win** for `onBeforeToolCall`, **AND** for `onShouldContinue`, sequential for the rest.

**Phases** (`ctx.phase`): `init`, `beforeModel`, `modelStream`, `beforeTools`, `afterTools`,
`structuredOutput`.

**Authoring helpers**: `defineChatMiddleware`, `createChatMiddleware().use(...).build()` (the
builder "enforces **provider-before-consumer ordering at compile time**"), `createCapability`,
`ChatMiddleware` / `ChatMiddlewareContext` types. **Built-in middleware**: `toolCacheMiddleware`,
`contentGuardMiddleware` (both `@tanstack/ai/middlewares`), `otelMiddleware`
(`@tanstack/ai/middlewares/otel`). Other middleware across packages: `withPersistence`,
`withGenerationPersistence`, `withSandbox`, `withLocks`, `withNgrokBridge`, `memoryMiddleware`.

**`withPersistence` sits at the middleware layer, over a store layer.** "`withPersistence` writes
the transcript, run status and any pending approvals into your own store"
([persistence/overview](https://tanstack.com/ai/latest/docs/persistence/overview)). Stores are
named contracts from `@tanstack/ai-persistence`
([persistence/store-reference](https://tanstack.com/ai/latest/docs/persistence/store-reference)):
`messages` (required), `runs`, **`interrupts`** ("Pending, resolved or cancelled human waits.
Needs `runs`."), `metadata`, `generationRuns`, `artifacts`, `blobs`. `InterruptStore` methods:
`create`, `resolve(interruptId, response?)`, `cancel(interruptId)`, `get`, plus `list*`. Named
groupings exist: `ChatTranscriptStores`, `ChatPersistenceStores`, `ChatWithInterruptsStores`.
Client-side, `persistence: true` (server-authoritative) vs `persistence: <adapter>`
(`localStoragePersistence()`, `sessionStoragePersistence()`, `indexedDBPersistence()`).
"Middleware turns behavior on from whichever stores are present, so there is no separate enable
list."

**Interrupts are the pause vocabulary**, and they sit at the protocol/stream layer, above tool
approval.

> "An interrupt is a pause. The run stops, hands you a decision to make, and then picks up exactly
> where it left off once you answer."
> — [interrupts/overview](https://tanstack.com/ai/latest/docs/interrupts/overview)

Kinds: `tool-approval`, `generic`, `unbound`. Client surface: an `interrupts` array from
`useChat`, each item carrying `resolveInterrupt(...)`, `cancel()`, `clearResolution()`; plus a
batch `resolveInterrupts(...)`. Server surface: `defineInterrupt()` registered on both
`chat({ interrupts })` and `useChat({ interrupts })`, emitted by middleware via
`onInterruptBoundary`. Boundaries are `beforeModel`, `afterModel`, `beforeTools`, `afterTools`.
External producers attach a binding with `withInterruptBinding` (constants
`INTERRUPT_BINDING_VERSION`, `INTERRUPT_BINDING_METADATA_KEY`, helpers `canonicalInterruptJson`,
`digestInterruptJson`); a bad binding yields `kind: 'unbound'` — "It remains visible, but has no
controls." A pause "spans **two runs**: the interrupted one ends, and the continuation is a new
run. One user-visible turn, two run lifecycles." And: "No database is required."

**`summarize()` is a separate activity, not a compaction middleware.** `summarize({ adapter, text,
maxLength?, style?, modelOptions? })` returns a `SummarizationResult`; the adapter is a distinct
one (`openaiSummarize`), the hook is `useSummarize()`, types are `SummarizationOptions` /
`SummarizationResult` ([api/ai](https://tanstack.com/ai/latest/docs/api/ai)). Nothing in the docs
wires it into the agent loop as context compaction. Conversation memory is a _different_ thing
again: `@tanstack/ai-memory` and `memoryMiddleware` with "the recall/save adapter contract."
