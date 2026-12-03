# TanStack AI inventory, part 3: middleware, long conversations, advanced, Effect, tests

Date: 2026-12-03. Part of [`tanstack-ai-capability-inventory.md`](./tanstack-ai-capability-inventory.md).
The index gives the labels, the path prefixes (`D/`, `P/`, `E/`), the area codes, and the meaning of
the column "With a coding CLI". `CC/` = `P/ai-claude-code/src/`.

## 1. Middleware (`@tanstack/ai`)

For the engine, a coding-agent turn is one model call with no tool phase. Thus each hook that runs
"for each model call" runs one time, and each tool hook does not run.

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| Run hooks | `setup`, `onConfig`, `onStart`, `onIteration`, `onChunk`, `onUsage`, and one of `onFinish`, `onAbort`, `onError` [D `D/advanced/middleware-advanced.md`]. | Yes. `onConfig` can set `systemPrompts`, `modelOptions` (for example `sessionId`) and `tools` before the CLI starts. `onChunk` sees each chunk. | Used: `ChatMiddleware` in `E/external-harness-runtime-workspace.ts`, `E/provider-runner.ts:137`. | HI, SS |
| Tool hooks | `onBeforeToolCall`, `onGuardToolCall`, `onAfterToolCall`, `onToolPhaseComplete` skip, guard, replace or audit a tool call [D same file]. | No (part 2, §1). | Not used. | TO |
| `onShouldContinue`, `onModelError` | Stop the loop; fix a failed model call and `ctx.retry()` [D same file]. | No loop. `onModelError`: not verified. | Not used. | none |
| Interrupt hooks | `onInterruptBoundary`, `onInterruptResolution` [D `D/interrupts/generic.md`]. | Part (part 2, §3). | Not used. | CM |
| Capabilities | `createCapability`, `requires`, `provides`, `setup`: typed values that one middleware gives to another, and to the adapter [D `D/advanced/middleware-advanced.md` "Capabilities"]. | Yes. The adapters read the sandbox, the policy, the projection and the durability from capabilities [S `CC/adapters/text.ts:254,483,506,511`]. This is the only side channel into an adapter. | Used: `ProjectionCapability`, `provideWorkspaceProjection` in `E/external-harness-runtime-workspace.ts`. | HI |
| `ctx.defer`, `ctx.abort`, `ctx.emitCustomEvent`, `ctx.emitActivity` | Work after the run, stop the run, send events and rows from a hook [D same file, `D/chat/activities.md`]. | Yes. | Not used. | SS |
| Sandbox hook group | `defineChatMiddleware({ sandbox: … })`: file hooks for one run [D `D/sandbox/observability.md` "Run-scoped hooks"]. | Yes. | Not used (`fileEvents: false`). | GIT |
| `toolCacheMiddleware` | Caches tool results by name and arguments [D `D/advanced/built-in-middleware.md`]. | No: tool hooks. | Not used. | none |
| `contentGuardMiddleware` | Redacts or blocks streamed text in `onChunk` [D same file]. | Yes [I]. | Own scrub of each event with `scrubSecrets` from `@tanstack/ai/byok`: `E/external-harness-runtime-workspace.ts:119`. | SS |
| `otelMiddleware` | Root span, one span for each model call, one for each tool; GenAI attributes; `captureContent` with `redact` [D `D/advanced/otel.md`]. | Part. One root span and one iteration span. No tool spans for bridged Tools (open issue 2223) and none for native tools [I]. | Not used. No OpenTelemetry import in `packages/engine/src` [R `rg`]. | VT |
| Locks | `LockStore`, `withLocks`, `InMemoryLockStore`, `defineLock` (`@tanstack/ai/locks`) [D `D/advanced/locks.md`]. | Yes. `withSandbox` uses the lock for resume-or-create. | Not used. | SS |
| `devtoolsMiddleware` | Sends server events to the devtools panel [D `D/getting-started/devtools.md`]. | Yes [I]. | Not used. | VT |

## 2. Long conversations

A coding CLI keeps its own context and compacts it itself. TanStack AI changes only the messages
that it sends to a model, and on a resumed CLI session the adapter sends only the last user
message [S `CC/messages/prompt.ts:45`]. Thus the four middleware rows below do nothing useful for a
CLI lead. This confirms the newer note `tanstack-ai-harness-for-chat-and-workflows.md` §2.

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `withCompaction` (`@tanstack/ai-compaction`) | Shrinks the provider view before a model call: `evictOldest`, `summarizeOldest`, `clearToolResults`, `composeStrategies`, native provider compaction, a retry on `CONTEXT_OVERFLOW_CODE`, `countTokens: 'usage'`, background summaries, checkpoints, `compactNext` [D `D/advanced/compaction.md`, `compaction-advanced.md`]. | No. No coding-agent adapter emits `CONTEXT_OVERFLOW_CODE` [R `rg` in `ai-claude-code`, `ai-codex`, `ai-acp`: no match]. | Not used. | LC (provider-direct only) |
| Context optimization (`@tanstack/ai-optimize`) | Truncates marked fields of tool results in the model view; `retrieve_context` gives the original [D `D/advanced/context-optimization.md`]. | No. | Not used. | LC |
| Prompt caching | `promptCache` and the `threadId` as the cache key [D `D/advanced/prompt-caching.md`]. | No. The CLI owns its cache. | Not used. | LC |
| Mid-conversation changes | Adds a tool or system prompt inside the conversation to keep the cache [D `D/advanced/mid-conversation-changes.md`]. | No. | Not used. | LC |
| Memory (`@tanstack/ai-memory`) | `memoryMiddleware` recalls memory into the prompt and saves each turn; adapters `inMemory`, `redis`, `hindsight`, `mem0`, `honcho`; a contract suite [D `D/memory/overview.md`, `adapters.md`, `custom-adapter.md`]. | Not verified. Recall changes the prompt, so the result depends on where the adapter puts it. | Not used. | LC |
| Usage for a context meter | `RUN_FINISHED.usage` has prompt tokens and cache details [D `D/chat/stream-events.md` "Token usage"]. | Part. Claude Code also reports `modelUsage` for each model, with `contextWindow` and `costUSD`, one time at the end of the turn [S `CC/stream/sdk-types.ts:99`, `CC/stream/translate.ts:117`]. The message kind `compact_boundary` is in the types, and the translator makes no chunk for it [S `sdk-types.ts:149`; R `rg compact translate.ts`: no match]. | Keeps usage: `preserveUsage`, `withUsage` in `E/external-harness-runtime-events.ts`. | LC |

## 3. Advanced

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| Test with a fake model | `fakeText()` from `@tanstack/ai/testing` answers from a script: text, thinking, tool calls, errors, usage [D `D/advanced/testing.md`; S `P/ai/src/testing/fake-text.ts:378`]. | It replaces the adapter. It tests Tools, middleware and persistence with no CLI. | Not used. Own `scriptedAdapter`: `E/testing/scripted-adapter.ts`. The subpath is in the installed 1.0.0 [R `package.json` exports]. | VT |
| A fake CLI | `claudeExecutable`, `codexExecutable`, `grokExecutable` name the program that the adapter starts [S `CC/adapters/text.ts:118`, `P/ai-codex/src/adapters/text.ts:116`]. ACP takes a `command`. | A script can print recorded CLI output. | Own `E/replay-harness.ts` replays stored Run events behind the `HarnessRunner` seam. | VT |
| Runtime adapter switching | A map of adapter factories; saved history survives a model change [D `D/advanced/runtime-adapter-switching.md`]. | Part. A switch between CLIs flattens the history to text [S `CC/messages/prompt.ts:49`]. | Own descriptors for each Harness. | CM, HI |
| BYOK | `defineByok`, `getByokKey`, `keyedAdapter`; each adapter has a `/byok` entry [D `D/advanced/byok.md`]. | Part. `claudeCodeByok` names the env var. | Used for the env name: `packages/claude-code/src/harness.ts:61`. | none |
| Keys on the server | `CredentialStore`, `storedProviderKeys`, compare-and-set (`@tanstack/ai/byok/server`) [D `D/advanced/server-keys.md`]. | Host-side. | Own `E/credential-store.ts` (machine-level Connections, ADR 0017). | none |
| Typed options, extend adapter, tree-shaking | Type helpers for model options [D `D/advanced/*.md`]. | Not relevant. | Not used. | none |
| Agent Skills for the library | `SKILL.md` files in each package, loaded with TanStack Intent [D `D/getting-started/agent-skills.md`]. | Not relevant. | Used: `AGENTS.md` "Skill Loading". | VT |

## 4. Effect (`@tanstack/ai-effect` 0.1.2)

Not in the Cogwork catalog. The package needs `effect` 4.1 or later [D `D/effect/index.md`].

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `AI.chat` | Core `chat()` as a `Stream<StreamChunk, AIError>`, or an `Effect` with `stream: false` or `outputSchema`. Interruption aborts the run and runs `onAbort` [D `D/effect/index.md`, `D/api/ai-effect.md`; S `P/ai-effect/CHANGELOG.md` 0.1.1]. | Yes. It passes the options to core `chat()` [S `P/ai-effect/src/chat.ts:196`]. | Own bridge: `bridgeChat` in `E/provider-bridge.ts:57` and `abortOnReturn` in `E/external-harness-runtime.ts:259`. | HI, SS |
| `RUN_ERROR` handling | A `RUN_ERROR` chunk does not fail the `Stream`. Only a throw does [D `D/effect/activities.md`]. | Yes. | `bridgeChat` fails the stream with a typed `HarnessError` on `RUN_ERROR` (`E/provider-bridge.ts:64`). `AI.chat` does not do this. | HI |
| `AI.serverTool`, `AI.toolSchema` | A tool is a function that returns an Effect. Its services become requirements of the stream. `toolSchema` turns an Effect Schema into a tool schema. A failed Effect becomes a tool error. An abort interrupts the tool fiber [D `D/effect/tools.md`]. | Yes [I]. The package turns it into a core tool with `execute` [S `P/ai-effect/src/chat.ts:201`], and the bridge calls `execute`. Not run. | Own: `toolDefinition().server((input, ctx) => runPromise(effect, { signal }))` and `Schema.toStandardJSONSchemaV1` in `E/publish-pull-request-tool.ts:7-17`. | TO |
| Activities as Effects | `summarize`, `generateImage` and the others as `Effect` or `Stream` [D `D/effect/activities.md`]. | Not relevant. | Not used. | none |
| Not in the package | No Effect form of middleware, of persistence stores, or of `@tanstack/ai-harness` [S `P/ai-effect/src/index.ts`: 4 files, 508 lines]. | | Cogwork runs Effects in hooks with `runPromise`. | |

## 5. Verification and tests: the kits in the packages

| Kit | What it checks | Cogwork today |
|---|---|---|
| `@tanstack/ai/testing` | `fakeText()` (§3). | Not used. |
| `@tanstack/ai-persistence/testkit` | `runPersistenceConformance` for each store, also `log` and `sessions` [D `D/persistence/build-your-own-adapter.md`]. | Not run [R `rg conformance packages/engine/src`: no match]. |
| `@tanstack/ai-sandbox/testkit` | Conformance for the instance store, checkpoints, the journal, takeover and the reaper [S `P/ai-sandbox/src/testkit/`]. | Not used. |
| `@tanstack/ai-skills/testing` | A Vitest suite for a `SkillSource` [D `D/skills/writing-adapters.md`]. | Not run. |
| `@tanstack/ai-memory` contract suite | For a `MemoryAdapter` [D `D/memory/custom-adapter.md`]. | Not used. |
| `InMemoryTransport`, `createMCPClient({ server })` | MCP tests in one process [D `D/tools/mcp-advanced.md`, `D/mcp/server.md`]. | Not used. |
| Run journal | A test can seed a journal file and read it back with `readJournal` [D `D/sandbox/journal-advanced.md`; S `P/ai-sandbox/src/journal-reader.ts:357`]. | Not used. |

## 6. What this part gives the later tickets

- **Long conversations.** For a CLI lead, TanStack AI gives the numbers (usage, and for Claude Code
  the context window and the cost) and not the compaction. Compaction is a native action of the CLI.
- **Harness interaction.** A capability is the documented way to give an adapter an object. The
  live-turn prototype uses it.
- **Tools.** `@tanstack/ai-effect` matches the form that Cogwork already writes by hand for each
  Engine tool.
