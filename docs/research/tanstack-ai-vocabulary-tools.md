## 2. Tools

**Umbrella noun: `tool`. There is no broader one.** The vocabulary:

| Term                                                                                     | What it is                                                                                                                                |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `toolDefinition(config)`                                                                 | the isomorphic definition step; config keys `name`, `description`, `inputSchema`, `outputSchema?`, `needsApproval?`, `lazy?`, `metadata?` |
| `.server(fn)` / `.client(fn)`                                                            | the implementation step, producing a `ServerTool` / `ClientTool`                                                                          |
| `ToolDefinition`, `ToolDefinitionConfig`, `ToolDefinitionInstance`, `Tool`, `ToolConfig` | exported interfaces ([reference/interfaces](https://tanstack.com/ai/latest/docs/reference/interfaces/ToolDefinition))                     |
| `ToolExecutionContext`                                                                   | second arg to `.server()`: `{ context, toolCallId, emitCustomEvent }`                                                                     |
| `ToolCall`, `ToolCallPart`, `ToolResultPart`                                             | message parts                                                                                                                             |
| `ToolCallState` / `ToolResultState`                                                      | two separate state sets, see below                                                                                                        |
| `InferToolInput` / `InferToolOutput` / `InferToolName`                                   | type helpers                                                                                                                              |

**"Isomorphic tool system"** is the term of art for define-once/implement-per-environment
([tools/tools](https://tanstack.com/ai/latest/docs/tools/tools)). Categories the docs name
separately, never merged: **server tools**, **client tools**, **hybrid tools**, **provider tools**
(provider-native like web search / code execution), **native tools** (what an in-sandbox agent has
on its own: "Bash, file edits, and search"), **bridged tools** (host `chat()` tools proxied into a
sandbox over a host-side MCP tool-proxy, gated by "a **random per-run bearer token**").

**States** — two sets, and the docs call this out as canonical
([tools/tool-architecture](https://tanstack.com/ai/latest/docs/tools/tool-architecture)): call
states on the `tool-call` part are `awaiting-input`, `input-streaming`, `input-complete`,
`approval-requested`, `approval-responded`; result states on the sibling `tool-result` part are
`streaming`, `complete`, `error`.

**Lazy tools.** `lazy: true` on a definition; "Tools marked with `lazy: true` are **not** sent to
the LLM upfront. Instead, a synthetic `__lazy__tool__discovery__` tool is created"
([tools/lazy-tool-discovery](https://tanstack.com/ai/latest/docs/tools/lazy-tool-discovery)). The
feature is "lazy tool discovery"; the comparison page also calls it "progressive disclosure."

**Tool registry.** `ToolRegistry` exists but is narrow — it is the Code Mode + snippets return
value, "Mutable registry containing all tools. Pass to `chat()` via `tools:
toolsRegistry.getTools()`"
([code-mode/code-mode-with-snippets](https://tanstack.com/ai/latest/docs/code-mode/code-mode-with-snippets)).
Plain `chat()` has no registry; you pass a `tools` array.
