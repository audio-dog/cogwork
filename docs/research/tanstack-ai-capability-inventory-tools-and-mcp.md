# TanStack AI inventory, part 2: Tools, interrupts, MCP, Skills, code mode

Date: 2026-12-03. Part of [`tanstack-ai-capability-inventory.md`](./tanstack-ai-capability-inventory.md).
The index gives the labels, the path prefixes (`D/`, `P/`, `E/`), the area codes, and the meaning of
the column "With a coding CLI". `TB` = `P/ai-sandbox/src/tool-bridge.ts`.

## 1. How a Tool reaches a coding CLI: the tool bridge

A coding-agent adapter does not let `chat()` run the Tools. It starts an MCP server on the host for
the run (the tool bridge), and the CLI calls that server [D `D/sandbox/tools.md`]. The bridge calls
`tool.execute()` directly [S `TB:204`]. This one fact sets most limits in this part.

| The Tool gets through the bridge | The Tool does not get |
|---|---|
| `threadId`, `context` (the runtime context), `abortSignal`, `emitCustomEvent`, `emitActivity` [S `TB:204-214`] | `toolCallId`, `setResultMetadata`, `get` / `getOptional` for a middleware capability, `inputResponse` [S `TB:204-214`, `P/ai/src/types.ts:998`] |

- No middleware tool hook runs: `onBeforeToolCall`, `onGuardToolCall`, `onAfterToolCall`,
  `onToolPhaseComplete` [S `TB:204`; open `TanStack/ai` issue 2223, read with `gh`].
- The bridge does not check the input against `inputSchema` or the result against `outputSchema`.
  It sends the JSON Schema to the CLI and passes `args` as they arrive. `.server()` adds no check
  to `execute` [S `TB:186,204`, `P/ai/src/activities/chat/tools/tool-definition.ts:533`].
- A Tool with `needsApproval` makes the run fail before the agent starts [S `TB:162`]. A Tool with
  no `execute` (a client tool) is listed, and a call returns `Unknown tool` [S `TB:198`].
- A thrown error becomes the text `Tool execution failed: …` for the agent [S `TB:218`].
- The guide `D/sandbox/tools.md` "Use the sandbox from a tool" shows `context.get(SandboxCapability)`.
  The bridge context has no `get` [S `TB:204-214`]. A bridged Tool must take the sandbox handle
  from a closure. This is a difference between the guide and the code.

## 2. Tools (`@tanstack/ai`)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `toolDefinition().server()` | A typed server tool with Standard Schema or JSON Schema input [D `D/tools/server-tools.md`]. | Yes, through the bridge (§1). | Used for each Engine tool: `E/publish-pull-request-tool.ts:12`, `E/pull-request-tool.ts`, `E/issue-search-tool.ts`, `E/worktree-setup-tool.ts`, `E/tools/owned-tools.ts:194`. | TO, WA |
| Runtime context | `chat({ context })` gives tools and middleware typed values that the model never sees [D `D/advanced/runtime-context.md`]. | Yes [S `TB:206`]. | Not used. Tools close over services. | TO |
| Tool progress | `emitCustomEvent` and `emitActivity` from a running tool [D `D/tools/server-tools-advanced.md`, `D/chat/activities.md`]. | Yes [S `TB:210,213`]. | Not used. | TO, UI |
| Tool result metadata | `setResultMetadata` sends app-only data to the UI; the model does not see it [D `D/tools/tool-result-metadata.md`]. | No. The guide says so for the bridge, and the context has no setter [S `TB:204`]. | Not used. | TO, UI |
| `replay` and long-session fields | A tool says if a host can run it again after a crash [D `D/tools/server-tools-advanced.md` "Support a host that runs long sessions"]. | Only a host such as `@tanstack/ai-harness` reads them. | Not used. | TO |
| Client tools | The run pauses; the browser runs `.client()` and sends the result [D `D/tools/client-tools.md`]. | No [S `TB:198`]. | Not used. | TO |
| Tool approval (`needsApproval`, `approvalSchema`, `editedArgs`) | The run ends with an interrupt. The next run carries the decision [D `D/tools/tool-approval.md`, `D/interrupts/tool-approval.md`]. | No. The run fails at the start [S `TB:162`]. For the native tools of the CLI, see `sandbox.approval` in part 4. | Not used on a Harness. `E/interrupt-store.ts` stores interrupts for the provider runner. | TO, HI |
| Lazy tool discovery | `lazy: true` hides a tool behind a discovery tool. The engine adds the tool on the next model call [D `D/tools/lazy-tool-discovery.md`]. | No [I]. The bridge lists the Tools once when the CLI starts. A found Tool is not in that list. Not run. | Not used. | TO |
| Provider tools, provider skills | Web search, code execution and hosted skills that the provider runs [D `D/tools/provider-tools.md`, `provider-skills.md`]. | No. They need a model-provider adapter. The CLI has its own web tools. | Not used. | none |
| Sandboxed chat tools | `sandboxedChatTool()` runs a tool body in an isolate with limits (`@tanstack/ai-mcp-sandbox`) [D `D/tools/sandboxed-tools.md`]. | Yes [I]. It returns a plain server tool. | Not used. | TO |
| Tool call states | `awaiting-input` … `approval-requested` … on the `tool-call` part; `outcome` tells a denial from a failure [D `D/tools/tool-architecture.md`]. | Part. Native CLI tools arrive complete with their results. | Own states in `features/run-activity.ts`. | UI |

## 3. Interrupts (`@tanstack/ai`)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| Interrupt model | A run ends with `RUN_FINISHED` and `outcome: interrupt`. A new run with `parentRunId` and `resume` continues it. No database is necessary [D `D/interrupts/overview.md`, `D/architecture/approval-flow-processing.md`]. | Part. The model is "stop the run, start a new one". A CLI turn does not wait inside one process. | Uses the stores only (`E/session-store.ts:172`). | CM, HI |
| Generic interrupts | `defineInterrupt` + `onInterruptBoundary` pause at `beforeModel`, `afterModel`, `beforeTools`, `afterTools`. `onInterruptResolution` reads the answer [D `D/interrupts/generic.md`, `boundaries.md`, `apply-answers.md`]. | Part [I]. `beforeModel` and `afterModel` are around the one CLI turn. The two tool phases do not occur, because the engine runs no tools. Not run. | Not used. | CM, WM |
| Multiple interrupts | A batch resolves as one request. `InterruptStore.commitBatch` makes it atomic [D `D/interrupts/multiple.md`]. | Same as above. | Not used. | CM |
| External interrupts | Another system can put an AG-UI interrupt on the stream; the client shows it as `unbound` [D `D/interrupts/overview.md`]. | Yes. | Not used. | CM |

## 4. MCP client (`@tanstack/ai-mcp`)

Not in the Cogwork catalog. Cogwork gives MCP servers to the CLI with `mcpSkill`
(`E/external-harness-runtime-workspace.ts:63`) and filters their tools with its own HTTP gate
(`E/tool-gate.ts`, `E/tool-gate-http.ts`, 281 lines).

| Capability | What it does | With a coding CLI | Area |
|---|---|---|---|
| `createMCPClient`, `createMCPClients` | Connect over HTTP, SSE or stdio. A pool prefixes tool names. OAuth with `authProvider` [D `D/tools/mcp.md`, `D/tools/mcp-advanced.md`]. | Yes: host-side code. | TO |
| Managed MCP: `chat({ mcp })` | `chat()` finds the tools and closes the clients. `requestMeta` sends caller data as `_meta` [D `D/tools/mcp-managed.md`]. | Part. The tools join `tools` [S `P/ai/src/activities/chat/index.ts:6868`], thus the adapter bridges them [I]. `lazyTools` does not work (§2). Not run. | TO |
| `toolFilter`, `needsApproval` on the client | Hide tools or ask first [D `D/tools/mcp-advanced.md` "Limit and Gate Tools"]. | Part. `toolFilter` works. `needsApproval` makes the bridge fail [S `TB:162`]. | TO |
| MCP client input | A server asks for a form or a sample; `chat()` pauses with an `mcp_input_` interrupt [D `D/tools/mcp-input.md`]. | No. The bridge turns the thrown request into a tool error [S `TB:218`]. | TO |
| Resources, prompts, instructions | `mcpResourceToContentPart`, `mcpPromptToMessages`, `mcp.instructions` [D `D/tools/mcp-manual.md`]. | Yes: they become messages or system prompts. | TO |
| Type generation | A CLI writes types from a live server [D `D/tools/mcp-codegen.md`]. | Yes. | TO |
| MCP Events | Signed webhooks from a server: `subscribe`, verify, `onEvent` (`@tanstack/ai-mcp/events`) [D `D/tools/mcp-events.md`]. | Not related to the agent. It can start a Run. | WM (Trigger) |
| MCP Apps | `ui://` widgets as `ui-resource` parts; `createMcpAppCallHandler` [D `D/mcp/apps.md`]. | Not verified for a CLI. | UI |

## 5. Serve an MCP server (`@tanstack/ai-mcp/server`)

Here the coding CLI is the MCP host that calls Cogwork. The same `toolDefinition().server()`
values serve `chat()` and the MCP server [D `D/mcp/server.md`]. Cogwork uses none of it.

| Capability | What it does | Note | Area |
|---|---|---|---|
| `createMCPServer` | Serves server tools over HTTP: `server.fetch(request)`. `metadata.annotations` (`readOnlyHint` and others) tell the host what a tool does [D `D/mcp/server.md`]. | Fixed tool list: `listChanged: false`. | MCP, TO |
| `serveMCPStdio` | The same server on stdin and stdout [D `D/mcp/server-stdio.md`]. | stdout carries only the protocol. | MCP |
| Resources and prompts | `resourceDefinition`, `promptDefinition` [D `D/mcp/server-content.md`]. | | MCP |
| Auth | `jwtVerifier`, `introspectionVerifier`, `requiredScopes`, `oauthMetadataResponse`; the caller is on `ctx.context.authInfo` [D `D/mcp/server-auth.md`]. | The server is a resource server. It does not sign users in. | MCP |
| Sessions | `'stateless'` (default), `'memory'`, `'reject'` for spec 2025 clients [D `D/mcp/server-sessions.md`]. | Input and sampling on spec 2025 need `'memory'`. | MCP |
| Tasks | `execution: 'task'` returns a handle; the host polls. `taskStore` shares tasks [D `D/mcp/server-tasks.md`]. | Spec 2025-11-25 only. On spec 2026-07-28 the tool runs inline. A task cannot ask for input. | MCP, WM |
| `requestInput`, `sample` | A tool asks the user of the host, or asks for a model reply [D `D/mcp/server-input.md`, `server-sample.md`]. | Depends on the host. | MCP |
| Typed and in-process client | `createMCPClient<typeof server>` checks names at compile time. `createMCPClient({ server })` calls the tool function with no connection [D `D/mcp/server.md`]. | The in-process client skips `auth`. | VT, MCP |
| Sandboxed MCP tools | `sandboxedTool()` backs a tool with a signed snippet in an isolate [D `D/mcp/server-sandboxed-tools.md`]. | | MCP |

## 6. Skills (`@tanstack/ai-skills`)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `withSkills` | A catalog in the system prompt and a `load_skill` tool [D `D/skills/agent-skills.md`]. | Yes. Cogwork runs it on each Harness. The catalog goes out as a system prompt [S `P/ai-claude-code/src/adapters/text.ts:365`]; `load_skill` is bridged. | Used: `E/run-plan-skill-source.ts:40`, `E/external-harness-runtime.ts:423`. | TO, WA |
| Catalog options | `maxCatalogTokens`, `onLimitExceeded` as a reducer, `catalogPlacement`, `requireApproval` [S `P/ai-skills/src/middleware.ts:36-44`]. | `requireApproval` fails on the bridge (§1). | Own reducer `fitCatalog` in `E/run-plan-skill-source.ts:12`. | TO |
| Skill sources | `skillDirectory`, `staticSkills`, `aggregate`, `dedupe`, `filter`, `cache`; a `SkillSource` has `list` and `load` [D `D/skills/skill-sources.md`, `writing-adapters.md`]. | Yes. | Own `SkillSource`. The conformance suite `@tanstack/ai-skills/testing` is not run. | TO |
| `createResourceTool` | Lets the model read the files of a skill [D `D/skills/agent-skills.md`]. | Yes [I]. | Not used. | TO |
| Workspace skills | `agentSkill`, `gitSkill`, `fileSkill`, `mcpSkill` write skills in the native format of the CLI [D `D/sandbox/provisioning.md`]. | Yes. This is the native route. | `mcpSkill` only. | TO |

## 7. Code mode (`@tanstack/ai-code-mode`, isolate drivers)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `createCodeMode` | The model writes one TypeScript program that calls many tools in an isolate (`execute_typescript`) [D `D/code-mode/code-mode.md`]. | Part [I]. It is a server tool, so the bridge can carry it; its `code_mode:*` events use `emitCustomEvent` [D `D/sandbox/events.md` "Bridged tools send their own events"]. The CLI already has a shell. | Not used. | TO |
| Snippets, lazy tools, drivers | Saved programs; `discover_tools`; Node, QuickJS, Cloudflare, Daytona, E2B isolates [D `D/code-mode/*.md`]. | As above. | Not used. | none |

## 8. What this part gives the later tickets

- **Tools and outcomes.** A Cogwork Tool reaches each CLI today. Approval, run-once, a tool call
  id, and tool hooks do not. The map lists this under "Not yet specified".
- **Cogwork as an MCP server.** One Tool definition can serve the bridge of a Run and a
  `createMCPServer` endpoint for agents outside Cogwork.
- **Workflow authoring by the chat agent.** A Tool that edits a Workflow is a plain server tool.
  Nothing in TanStack AI is specific to it.
