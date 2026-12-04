## 11. Vocabulary quick-reference

| Concept                             | TanStack AI's name                                                     | Layer                                                   |
| ----------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------- |
| Agent entry point                   | `chat()`                                                               | activity                                                |
| One conversation / one execution    | thread (`threadId`) / run (`runId`)                                    | AG-UI protocol                                          |
| The loop                            | agentic cycle; iterations = model turns                                | `chat()`                                                |
| Loop control                        | `agentLoopStrategy`                                                    | `chat()` option                                         |
| Function calling                    | tools; `toolDefinition().server()/.client()`                           | `chat()` option                                         |
| Deferred tool schemas               | lazy tools / lazy tool discovery                                       | tool flag `lazy`                                        |
| Provisioned agent environment       | **skills** (`WorkspaceSkill`) + `plugins` + `instructions` + `secrets` | `defineWorkspace`                                       |
| Handing all of that to the agent    | **provisioning** (the activity); **projection** (the mechanism)        | `bootstrapWorkspace` + per-harness `projectWorkspace()` |
| MCP server for the in-sandbox agent | `mcpSkill(name, config)`                                               | workspace skill                                         |
| MCP server for your own `chat()`    | `chat({ mcp: { clients } })` via `createMCPClient`                     | `chat()` option                                         |
| Hosted provider bundle              | Provider Skills, inside `codeExecutionTool` / `shellTool`              | provider tool                                           |
| SKILL.md docs for coding agents     | Agent Skills, via TanStack Intent                                      | authoring                                               |
| Named command alias                 | **scripts** (`Record<string,string>`)                                  | `defineWorkspace`                                       |
| Guardrails                          | `defineSandboxPolicy` → `allow` / `ask` / `deny`, `default`            | `defineSandbox`                                         |
| Credential handle                   | `SecretRef` via `createSecrets` / `bearer`                             | workspace                                               |
| Where the agent runs                | provider (`localProcessSandbox`, `dockerSandbox`, …)                   | `defineSandbox`                                         |
| Which agent runs                    | harness adapter (`codexText`, `claudeCodeText`, …)                     | `chat({ adapter })`                                     |
| Turning a sandbox on                | `withSandbox(definition)` middleware                                   | `chat({ middleware })`                                  |
| Cross-middleware DI                 | capability (`createCapability`, `requires`/`provides`)                 | middleware                                              |
| Human pause                         | interrupt (`tool-approval` / `generic` / `unbound`)                    | protocol + client                                       |
| Storage                             | stores (`messages`, `runs`, `interrupts`, …) behind `withPersistence`  | middleware + adapter                                    |
| Schema-constrained output           | `outputSchema`; `structured-output.start` / `.complete`                | `chat()` option                                         |
| Wire events                         | AG-UI `StreamChunk` / `ChatStream` / `KnownCustomEvent`                | protocol                                                |
| Reusable LLM-written code           | **snippets** (formerly "skills")                                       | Code Mode                                               |
