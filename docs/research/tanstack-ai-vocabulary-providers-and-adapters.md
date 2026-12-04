## 10. Providers and adapters

**"Adapter" is the noun for a provider integration.** Two kinds, and the docs keep them distinct:

- **Provider adapters** — HTTP/SDK integrations, one export per activity per provider:
  `openaiText`, `openaiImage`, `openaiVideo`, `openaiSpeech`, `openaiTranscription`,
  `anthropicText`, `geminiText`, `openaiSummarize`, … "16 official LLM adapters" plus
  **community adapters** (their own docs section) and `openaiCompatible`. Extension points:
  `extendAdapter`, `createModel`, `BaseAdapter`, `AIAdapter` / `AIAdapterConfig`.
- **Harness adapters** — coding-agent CLIs. "A **harness adapter** is the second axis of a
  sandboxed run: it decides _which coding agent runs_ and translates that agent's work back into
  `chat()` stream chunks" ([sandbox/harnesses](https://tanstack.com/ai/latest/docs/sandbox/harnesses)).
  The five: `grokBuildText`, `claudeCodeText`, **`codexText`**, `opencodeText`, and
  `acpCompatible` / `acpCompatibleText`. "Every harness adapter declares
  `requires: [SandboxCapability]`, so `chat()` fails fast at the call site unless a sandbox is
  provided."

**The Codex adapter is `codexText`, package `@tanstack/ai-codex`**, docs page
[adapters/codex](https://tanstack.com/ai/latest/docs/adapters/codex). It "runs OpenAI Codex (via
the `@openai/codex-sdk`)"; "Unlike HTTP provider adapters, this is a **harness adapter**: Codex
runs its own agent loop and executes its own tools." Options: `cwd`, `sandboxMode`
(`'read-only' | 'workspace-write' | 'danger-full-access'`), `approvalPolicy` (default `'never'`),
`modelReasoningEffort`, `skipGitRepoCheck`, `networkAccessEnabled`, `webSearchMode`,
`additionalDirectories`, `authMode`, `apiKey`, `baseUrl`, `codexPathOverride`, `env`, `config`.
Per-call overrides go through `modelOptions`. Session resume is via the `codex.session-id` custom
event threaded back as `modelOptions.sessionId`.

**Auth is its own axis with its own page.** `authMode: 'api-key' | 'host'`; "The provider is where
the agent runs, not how it signs in"
([sandbox/auth](https://tanstack.com/ai/latest/docs/sandbox/auth)).

**MCP is a separate integration surface from adapters.** `@tanstack/ai-mcp` provides
`createMCPClient` / `createMCPClients`, `mcpTool`, `mcpResourceToContentPart`,
`mcpPromptToMessages`; managed mode is `chat({ mcp: { clients, connection } })` where
`connection: 'close'` is the default and `chat()` "discovers the tools and closes the client when
the run ends"; manual mode spreads `await client.tools([toolDefinition(...)])` into `tools` for
full typing. MCP Apps adds `ui://` resource widgets, `UIResourcePart`, `useMcpAppBridge`,
`McpSessionStore`.
