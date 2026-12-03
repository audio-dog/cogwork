# TanStack AI capability inventory for the chat and the Workflow rework

Date: 2026-12-03. Resolves [#1516](https://github.com/audio-dog/cogwork/issues/1516), part of the
map [#1510](https://github.com/audio-dog/cogwork/issues/1510). Primary sources: `TanStack/ai` `main`
at `f18a309f1` (2026-12-03, a `git archive` copy of the clone), and Cogwork `origin/main` at
`079e7b539`. This file lists what exists. It does not design Cogwork's solution.

**Answer.** TanStack AI has a part for almost each area of the map. Cogwork uses a narrow set: the
`chat()` call, three coding-agent adapters, the sandbox definition, the tool bridge, `withSkills`,
and the persistence contract for the provider runner. It uses no client or UI package, no MCP
package, no resumable stream, no activity row, no `@tanstack/ai-effect`, and no part of
`@tanstack/ai-harness`. The limit that decides most cells is this: for the engine, a coding CLI
turn is one model call with no tool phase. Each feature outside the model call works with a CLI
(stream, transport, client, UI, persistence, delivery, sandbox). Each feature inside the agent loop
does not (tool hooks, approvals of a Tool, client tools, lazy tools, compaction, steer).

## How to read the parts

Labels: **[D]** read in docs, **[S]** read in source, **[R]** ran, **[I]** inference. Paths:
`D/` = `docs/` and `P/` = `packages/` in `TanStack/ai`; `E/` = `packages/engine/src/` in Cogwork.
**N1**, **N2**, **N3** are the notes on the branch `research/tanstack-ai-harness-live-turn`:
`tanstack-ai-harness-for-chat-and-workflows.md`, `coding-cli-live-turn-tests.md`,
`tanstack-ai-live-turn-prototype.md`.

Column **"With a coding CLI"**: **Yes** = works the same; **Part** = works with the named limit;
**No** = needs TanStack AI to make the model calls itself.

Area codes: **CM** conversation model; **HI** Harness interaction; **TO** Tools and outcomes;
**WM** Workflow model; **WA** Workflow authoring by the chat agent; **SS** storage and streaming;
**UI** app UI; **GIT** Git in the chat; **VT** verification and tests; **LC** long conversations;
**MCP** Cogwork as an MCP server.

| Part | Content |
|---|---|
| [1. Chat and UI](./tanstack-ai-capability-inventory-chat-and-ui.md) | Chat and streaming, structured outputs, transports, `@tanstack/ai-client`, `@tanstack/ai-react`, UI recipes |
| [2. Tools and MCP](./tanstack-ai-capability-inventory-tools-and-mcp.md) | The tool bridge, Tools, interrupts, MCP client, MCP server, Skills, code mode |
| [3. Middleware and context](./tanstack-ai-capability-inventory-middleware-and-context.md) | Middleware, compaction, memory, advanced guides, `@tanstack/ai-effect`, test kits |
| [4. Storage and sandbox](./tanstack-ai-capability-inventory-storage-and-sandbox.md) | Persistence, resumable streams, sandboxes, durable runs |
| [5. `@tanstack/ai-harness`](./tanstack-ai-capability-inventory-ai-harness.md) | The 46 guides, each with the result for a CLI lead |
| [6. Coding-agent adapters](./tanstack-ai-capability-inventory-coding-agent-adapters.md) | Claude Code, Codex, ACP, OpenCode, Grok Build; the packages not examined |

## Packages: version on `main`, and the Cogwork pin

Cogwork pins each `@tanstack/ai*` package at 1.0.0 [S `pnpm-workspace.yaml:19-29`]. Versions on
`main` are from each `package.json`.

| Package | `main` | Cogwork | Package | `main` | Cogwork |
|---|---|---|---|---|---|
| `@tanstack/ai` | 1.11.0 | 1.0.0, used | `@tanstack/ai-client` | 1.4.0 | no |
| `@tanstack/ai-sandbox` | 1.7.0 | 1.0.0, used | `@tanstack/ai-react` | 1.3.0 | no |
| `@tanstack/ai-sandbox-local-process` | 1.0.1 | 1.0.0, used | `@tanstack/ai-mcp` | 1.3.3 | no |
| `@tanstack/ai-claude-code` | 1.1.0 | 1.0.0, used | `@tanstack/ai-harness` | 0.6.2 | no |
| `@tanstack/ai-codex` | 1.2.0 | 1.0.0, used | `@tanstack/ai-effect` | 0.1.2 | no |
| `@tanstack/ai-acp` | 1.1.1 | 1.0.0, used | `@tanstack/ai-compaction` | 1.1.0 | no |
| `@tanstack/ai-persistence` | 1.2.0 | 1.0.0, used | `@tanstack/ai-optimize` | 0.1.0 | no |
| `@tanstack/ai-skills` | 1.0.5 | 1.0.0, used | `@tanstack/ai-memory` | 1.1.0 | no |
| `@tanstack/ai-anthropic`, `-openai`, `-gemini` | not read | 1.0.0, used | `@tanstack/ai-durable-stream` | 1.0.1 | no |

Features that need the dependency update [S each `CHANGELOG.md`]: activity rows, `emitActivity`,
`sandbox.approval` and `respondToSandboxApproval` (`@tanstack/ai` 1.10.0, `@tanstack/ai-sandbox`
1.7.0, `@tanstack/ai-client` 1.4.0, `@tanstack/ai-claude-code` 1.1.0); tool result metadata
(`@tanstack/ai` 1.7.0).

## (a) Capabilities that fit the plan and that Cogwork does not use, in order of value

1. **The session layer of `@tanstack/ai-harness`**: inputs with an `inputId`, the queue, thread
   settings, a session index (list, title, status, rename, archive, fork), usage totals. N1 §2 ran
   the turn, the queue, a cancel and the usage with a CLI lead [R]; the index and the settings are
   from the guides. Steer, waits, `permissions()`, `durableTool` and compaction do not reach the
   CLI on `main` (part 5).
2. **`@tanstack/ai-client` and `@tanstack/ai-react`**: `ChatClient`, `useChat`, `createChatHook`,
   and a transport over a function (`stream()`, `rpcStream()`) or a persistent channel. They give
   message parts, tool cards, subagent cards, the queue, interrupts and hydration (part 1, §3-4).
3. **Work with no person**: `session.runTool` (one Tool with no model turn, through hooks,
   `permissions()`, approvals and durable steps), `host.submit`, `session.schedule`, workers
   (part 5, §2). With a CLI as the agent, this is the only route on `main` where a Tool call gets
   approval and run-once: the session calls the Tool, not the CLI.
4. **`sandbox.approval`**: an approval for a native action of Claude Code or of an ACP agent, as
   two runs, with a stored row and `respondToSandboxApproval` (part 4, §3). Not Codex.
5. **Activity rows**: `defineActivityType` and `emitActivity` give a typed, stored row from a Tool
   that a CLI calls [S `P/ai-sandbox/src/tool-bridge.ts:213`] (part 1, §1).
6. **Resumable streams**: the `StreamDurability` contract and `joinRun` let a reload or a second
   window continue a reply with no second model call (part 4, §2).
7. **`createMCPServer` and `serveMCPStdio`**: the same Tool definitions serve agents outside
   Cogwork, with auth, sessions and tasks (part 2, §5).
8. **`@tanstack/ai-effect`**: `AI.serverTool`, `AI.toolSchema`, `AI.chat` (part 3, §4).
9. **Test kits**: `fakeText()`, the conformance suites for persistence, sandbox and Skills, a fake
   CLI through `claudeExecutable` / `codexExecutable`, and the run journal (part 3, §3 and §5).
10. **Chat persistence for a Harness run**: `withPersistence` with an `activities` store, and
    `reconstructChat`. A stored CLI run keeps tool calls and results; it loses reasoning, custom
    events and the order of text between tool calls (part 4, §1).
11. **Agents that direct agents** in `@tanstack/ai-harness`: `agents.<name>.start`, `send({ to })`,
    handoffs, one log for a session tree (part 5, §3).
12. **File state**: portable snapshots with fork, `sandbox.file.diff`, file hooks, the `snapshots()`
    undo plugin (part 4, §3-4; part 5, §4).
13. **Generic interrupts**: `defineInterrupt` for a typed question before or after a CLI turn
    (part 2, §3).
14. **`@tanstack/ai-mcp` client**: `chat({ mcp })` with `toolFilter` (part 2, §4).
15. **Context numbers**: Claude Code reports `contextWindow` and cost for each model at the end of a
    turn (part 3, §2).

## (b) Places where Cogwork has its own code for something TanStack AI has

| Cogwork code | TanStack AI | Note |
|---|---|---|
| `bridgeChat` (`E/provider-bridge.ts:57`), `abortOnReturn` (`E/external-harness-runtime.ts:259`) | `AI.chat` | `AI.chat` does not fail the stream on a `RUN_ERROR` chunk; `bridgeChat` does. |
| `toolDefinition().server((input, ctx) => runPromise(…))` and `Schema.toStandardJSONSchemaV1` in each `E/*-tool.ts` | `AI.serverTool`, `AI.toolSchema` | The package has the same form [S `P/ai-effect/src/chat.ts:196-207`]. |
| `E/testing/scripted-adapter.ts` | `fakeText()` | In the installed 1.0.0. |
| Event folds: `E/session-store.ts:125`, `features/run-activity.ts`, `features/run-transcript.ts`; the event schema `packages/contracts/src/ag-ui.ts` | `StreamProcessor`, `ChatClient`, `useChat`, `createChatHook` | 864 lines in the two desktop files. |
| `apps/desktop/src/renderer/src/components/markdown.tsx` | `TextPart` | Same libraries below. |
| `E/tools/file-diff-feed.ts`, `file-diff-batch.ts`, `file-diff-git.ts` (1,175 lines) | `fileEvents: { diff: true }`, file hooks, `watchWorkspace` | Cogwork turned the built-in off for a recorded reason (`E/external-harness-runtime.ts:308`). |
| `E/tools/owned-tools.ts`, `owned-tools-search.ts` (725 lines) | `workspaceTools()` | Only as a plugin of `@tanstack/ai-harness`. |
| `E/tool-gate.ts`, `E/tool-gate-http.ts` (281 lines) | `toolFilter` on an MCP client with `chat({ mcp })` | A different route: the tools then go through the bridge. |
| `E/subagent-runner.ts` | `chat({ subagents })` | Not usable with `outputSchema` [S `P/ai/src/activities/chat/index.ts:6631`]. The recorded reason still holds. |
| `fitCatalog` (`E/run-plan-skill-source.ts:12`) | `onLimitExceeded` of `withSkills` | In the installed 1.0.0. |
| `E/crash-recovery.ts`, `E/resume-policy.ts`, `E/run-control.ts`, `E/session-choice.ts` | Durable sessions and inputs of `@tanstack/ai-harness`; durable sandbox runs | N1 §5 has the detail. |
| `E/daemon-event-bus.ts`, the watch RPC | `StreamDurability`, `joinRun` | |
| `E/read-model.ts`, `E/projector.ts` (list of Sessions) | `SessionIndexStore`, `reconstructChat` | |
| `E/replay-harness.ts` | Run journal, fake CLI executable | A different seam. |
| `E/credential-store.ts` | `CredentialStore`, `oauthConnector` | A different model (N1 §5). |

## Where this confirms or corrects the earlier notes

- **N1, N2 confirmed on today's `main`.** The four gaps stay: no steer, no question, no wait inside
  a turn (except ACP `onPermissionRequest`), Codex on `codex exec`. No code of the prototype (N3) is
  upstream [R `rg "onStdin|live-turn|adapter-request"` in four packages: no match].
- **N1 §4, addition.** N1 describes the Claude Code approval as "denies, then re-run". On `main`
  this is a complete route: the `sandbox.approval` row, `respondToSandboxApproval` on `ChatClient`
  [S `P/ai-client/src/chat-client.ts:3777`], and the `activities` store. N1 found no answer path in
  `P/ai-harness/src`; that is still true. The answer path is in `@tanstack/ai-client`.
- **N1 §5, narrower.** "Outcome as a Tool / `durableTool`: fails through the bridge" is true when
  the CLI calls the Tool. `session.runTool` does not use the bridge, and it gives the call an id
  from the input id [S `P/ai-harness/src/tool-turn.ts:21-27`].
- **N1 §2, addition.** The bridge also gives a Tool no `get` for a capability, no
  `setResultMetadata`, and no schema check of its input (part 2, §1).
- **Older notes, out of date.** `tanstack-ai-harness-structured-outputs.md` says that the stream
  path leaves validation to the caller; the guide now says that the engine validates first
  [D `D/structured-outputs/overview.md`]. `tanstack-ai-audit.md` says that TanStack AI has only
  API-key sign-in; `main` has plan sign-in for Codex and Grok Build [D `D/harness/plan-sign-in.md`].

## (c) What this work did not verify

- **Nothing ran.** No `chat()` call, no CLI, no model call. Each **[I]** cell is from source or
  from a guide. These were not run with a coding-agent adapter: `chat({ subagents })`,
  `chat({ mcp })`, lazy tools, generic interrupts, `AI.serverTool`, `sandboxedChatTool`,
  `memoryMiddleware`, `contentGuardMiddleware`, `onModelError`, `session.runTool`.
- **Depth of reading.** 213 guides were read as a digest: the description, each heading, and the
  first 200 to 700 characters of each section. Code samples were not read. For
  `@tanstack/ai-harness`, the intro and the headings of each guide, and four guides in more depth.
- **Structured output validation** for a coding-agent adapter on the stream path.
- **The client in Electron.** `ChatClient` over an RPC transport, `createSessionView`, and
  hydration with no HTTP route.
- **A coding CLI as an MCP host** of a Cogwork server: `requestInput`, tasks, and tool annotations
  in Claude Code, Codex and Cursor.
- **Portable snapshots** on the local-process provider. OpenCode and Grok Build: guides only.
- **API changes** between 1.0.0 and `main` for the calls that Cogwork makes.
- **Issue 2223.** Its title names only OpenTelemetry tool spans. The map and N1 use it for approval
  and run-once on the bridge. The cause is the same line [S `P/ai-sandbox/src/tool-bridge.ts:204`].
