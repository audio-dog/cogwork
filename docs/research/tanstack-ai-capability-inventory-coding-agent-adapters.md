# TanStack AI inventory, part 6: the coding-agent adapters, and the packages not examined

Date: 2026-12-03. Part of [`tanstack-ai-capability-inventory.md`](./tanstack-ai-capability-inventory.md).
The index gives the labels, the path prefixes (`D/`, `P/`, `E/`) and the area codes. `CC/` =
`P/ai-claude-code/src/`, `CX/` = `P/ai-codex/src/`, `ACP/` = `P/ai-acp/src/`.

TanStack AI calls these packages "harness adapters". In Cogwork they are the adapters for a
**Harness**. Each one is a text adapter: `chat({ adapter })` starts the CLI in a sandbox, and one
`chat()` call is one full agent turn [D `D/adapters/claude-code.md` "How it works"]. All rows serve
the area **Harness interaction** unless a row names another area.

## 1. What each adapter does with a `chat()` option

| `chat()` input | Claude Code (`@tanstack/ai-claude-code` 1.1.0) | Codex (`@tanstack/ai-codex` 1.2.0) | ACP (`@tanstack/ai-acp` 1.1.1, `acpCompatible`) |
|---|---|---|---|
| Start | `claude -p --output-format stream-json` for each call [S `CC/adapters/text.ts:315-321`] | `codex exec --experimental-json` for each call [S `CX/adapters/text.ts:244`] | A stdio command, or your own `openTransport` (WebSocket) [D `D/adapters/acp-compatible.md`] |
| `messages` | Text parts only. With `sessionId`: only the last user message. Without: `Previous conversation:` plus flattened text [S `CC/messages/prompt.ts:14,45,49`] | Text parts only [S `CX/messages/prompt.ts:14`] | Text parts only [S `ACP/messages/prompt.ts:14`]. On a resumed session only the last user message [D] |
| `systemPrompts` | `--append-system-prompt`, or `--system-prompt` with `systemPromptMode: 'replace'` [S `CC/adapters/text.ts:365-374`] | Put before the prompt text [S `CX/adapters/text.ts:414-419`] | Put before the prompt text [S `ACP/adapters/compatible.ts:338-342`] |
| `modelOptions.sessionId` | `--resume`. The id arrives as the `CUSTOM` event `claude-code.session-id` [D] | Resumes the thread; `codex.session-id` [D] | `loadSession` when the agent has it; `<name>.session-id` [S `ACP/session/acp-client.ts:181`] |
| `tools` | Bridged as `mcp__tanstack__<name>`; the adapter removes the prefix [D] | Bridged with your names [D] | Bridged over MCP in `newSession` [D] |
| `toolChoice` | `'none'` or a named tool also turns off the built-in tools (`--tools "" --strict-mcp-config`). `'required'`: a warning only [S `CC/adapters/text.ts:360,468`] | Limits the bridged Tools only [D] | Limits the bridged Tools only [D] |
| `outputSchema` | Native `--json-schema` | Native `--output-schema` | Schema in the prompt; parse the last text [D `D/structured-outputs/harnesses.md`] |
| `reasoning` | `--effort`, or a token budget [D] | `model_reasoning_effort` [D] | None |
| Sandbox policy | Mapped to permission flags. With a policy, a permission tool on the bridge decides each `ask` [S `CC/adapters/text.ts:516-529`] | Mapped to its approval and sandbox settings. A deny-only command list is not enforced [D `D/sandbox/policy.md` "How adapters map a policy"] | Decides each `session/request_permission` [D] |
| `abortController` | Stops the process [S `CC/adapters/text.ts:683`] | Stops the process | Sends `session.cancel()` [S `ACP/adapters/compatible.ts:573`] |

## 2. What comes back on the stream

| Output | Claude Code | Codex | ACP |
|---|---|---|---|
| Text and reasoning | Deltas with `--include-partial-messages`; thinking as `REASONING_*` [S `CC/adapters/text.ts:327`, `CC/stream/translate.ts:365`] | Text in larger pieces [D `D/adapters/codex.md` "Text streaming"] | `agent_message_chunk`, `agent_thought_chunk` [S `ACP/stream/translate.ts:305,344`] |
| Native tools | Tool-call parts with results: `Read`, `Edit`, `Bash` … | `command_execution`, `file_change`, `todo_list` … as resolved tool calls [S `CX/stream/translate.ts:55-69,160`] | `tool_call`, `tool_call_update` [S `ACP/stream/translate.ts:372,379`] |
| Plan | A normal tool call (`TodoWrite`) [I] | `todo_list` item [S above] | The `plan` update becomes a `CUSTOM` event when the app names it [S `ACP/stream/translate.ts:394`] |
| Usage | Tokens, cache, `total_cost_usd`, `modelUsage` with `contextWindow` [S `CC/stream/translate.ts:91-120`, `CC/stream/sdk-types.ts:99`] | Tokens, cached, reasoning tokens; no cost [S `CX/stream/translate.ts:134-148`] | Tokens from `usage_update` [S `ACP/stream/translate.ts:90,303`] |
| File changes | `file.changed`: the whole `git diff` one time after the run [S `CC/adapters/text.ts:129,762`] | None [R `rg file.changed` in `CX/`: no match] | `file.changed`, the same [S `ACP/adapters/compatible.ts:185,752`] |
| Approval request | `sandbox.approval` row, then the run ends (part 4, §3) | None: `approvalPolicy` default `never` [D `D/adapters/codex.md`] | The row, with `permissions: 'interactive'`. Or your `onPermissionRequest`, which can return a Promise and thus wait [S `ACP/adapters/compatible.ts:179,353`; S N2] |
| Run journal | Yes | Yes | No [D `D/adapters/grok-build.md` "Protocols and durable runs"] |

## 3. What no adapter does on upstream `main`

Each line confirms N1 and N2 (`tanstack-ai-harness-for-chat-and-workflows.md` §4,
`coding-cli-live-turn-tests.md`) with a read of `main` at `f18a309f1`.

| Missing | Evidence | Area |
|---|---|---|
| Input during a turn (steer) | The process gets one prompt. `claude -p` with no `--input-format stream-json` [S `CC/adapters/text.ts:315-321`]; `codex exec` [S `CX/adapters/text.ts:244`]. | HI |
| A question from the agent to the person | The ACP client has no question method [S N1 §4]. Claude Code `AskUserQuestion` reaches the permission tool (present only with a policy), which answers at once [S `CC/adapters/text.ts:434-447`; R N3]. | HI |
| An approval that waits inside the turn | Claude Code denies and ends the run [S `CC/adapters/text.ts:443-447`]. Only ACP `onPermissionRequest` can wait. | HI |
| Images and files in a prompt | The three prompt builders keep text parts only [S §1]. | CM |
| A long-lived CLI process | Each `chat()` call starts a process; the session id links the calls [D "Resume a session"]. | HI |
| Native compaction, or a compaction event | No chunk for `compact_boundary` (part 3, §2). | LC |
| Slash commands and modes of the CLI | ACP updates other than the five in §2 are not translated [S `ACP/stream/translate.ts:303-394`]. Claude Code: not examined. | HI |

## 4. Other adapter features

| Capability | What it does | Cogwork today | Area |
|---|---|---|---|
| Adapter options | Claude Code: `permissionMode` (default `bypassPermissions`), `allowedTools`, `disallowedTools`, `maxTurns`, `addDirs`, `settingSources`, `env`. Codex: `sandboxMode`, `approvalPolicy`, `skipGitRepoCheck`, `modelReasoningEffort` [D `D/adapters/*.md` "Adapter options"]. | Used: `packages/claude-code/src/harness.ts:326,385` (`settingSources: []`, effort in the config); `packages/codex-cli/src/harness.ts:374` (`approvalPolicy: "never"`). | HI |
| Executable override | `claudeExecutable`, `codexExecutable`, `grokExecutable` [S `CC/adapters/text.ts:118`, `CX/adapters/text.ts:116`]. | Used to pin the resolved executable. | HI, VT |
| `authMode` | `'host'` uses the login of the CLI; `'api-key'` passes a workspace secret [D `D/sandbox/auth.md`]. | Host login. | HI |
| `/byok` entry | Names the provider and the env var of the key [D `D/advanced/byok.md`]. | `claudeCodeByok`: `packages/claude-code/src/harness.ts:61`. | none |
| ACP transport | `spawnHandleToAcpTransport`, `AcpJsonRpcStream`, `openTransport`; the client covers `initialize`, sessions, a prompt turn, cancel and permission requests [D `D/adapters/acp-compatible.md` "Protocol coverage"]. | Used for Cursor: `packages/cursor-acp/src/harness.ts:308,429-433` (`permissions: "headless"`, a plan event name). | HI |
| `@tanstack/ai-acp/agent` | `serveAcp` makes a `@tanstack/ai-harness` session an ACP agent [S `ACP/agent/index.ts:943`]. | Not used. | none |
| OpenCode (`@tanstack/ai-opencode` 1.1.0) | Starts `opencode serve`, talks HTTP; schema in the prompt; `sandbox.approval` row; no journal [D `D/adapters/opencode.md`]. | Not used. | HI |
| Grok Build (`@tanstack/ai-grok-build` 1.2.0) | ACP by default, or `streaming-json` with a journal; schema in the prompt [D `D/adapters/grok-build.md`]. | Not used. | HI |
| `codingAgents` (`@tanstack/ai-sandbox/harness`) | Configuration for the delegate plugin of `@tanstack/ai-harness` (part 5, §3) [S `P/ai-sandbox/src/harness.ts:15-37`]. | Not used. | TO |

## 5. Packages and guides not examined (one line each)

- **Model-provider adapters** (OpenAI, Anthropic, Gemini, Vertex, Bedrock, Ollama, Grok, Groq,
  Mistral, Cohere, OpenRouter, gateways, OpenAI-compatible, and others): direct model calls.
  Cogwork uses `@tanstack/ai-anthropic`, `@tanstack/ai-openai` and `@tanstack/ai-gemini` in
  `E/provider-adapter.ts`.
- **Media generation** (`generateImage`, `generateVideo`, `generateSpeech`, `generateAudio`,
  3D, world, motion): activities with their own hooks and persistence.
- **Voice** (realtime chat, live voice, transcription, recording): `RealtimeClient` and adapters.
- **Embeddings** and **rerank**: `embedding()`, `rerank()`.
- **Evaluate** (`decide()` and the Jev decider): model-made choices; the subagent router uses it.
- **Computer use** (`@tanstack/ai-computer-use`, drivers, sandbox): a screen for a model.
- **Other UI frameworks** (Solid, Vue, Svelte, Preact, Angular, Octane, Remix, React Native): the
  same client on another framework.
- **`@tanstack/ai-vercel-compat`** and the migration guides: a bridge to the Vercel AI SDK.
- **Community adapters** (Decart, Cencori, Cloudflare, Soniox, Mynth, Upstash): third parties.
  Upstash also gives a persistence backend and a `StreamDurability`.
- **`@tanstack/ai-isolate-*`**: isolate drivers for code mode and sandboxed tools.

## 6. What this part gives the later tickets

- **Harness interaction.** The three adapters that Cogwork uses are script-mode adapters. The
  live-turn features need a change in each adapter (N2, N3). Nothing on `main` has changed that
  since those notes.
- **Conversation model.** A CLI holds its own memory. TanStack AI holds only a session id and a
  text transcript. A switch of Harness inside a thread gives the new CLI flattened text.
- **Long conversations.** Claude Code is the only adapter that reports cost and a context window.
