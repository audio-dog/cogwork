# TanStack AI inventory, part 5: the 46 guides of `@tanstack/ai-harness`

Date: 2026-12-03. Part of [`tanstack-ai-capability-inventory.md`](./tanstack-ai-capability-inventory.md).
The index gives the labels, the path prefixes and the area codes. `G/` = `docs/harness/` in
`TanStack/ai`. Version on `main`: `@tanstack/ai-harness` 0.6.2, `@tanstack/ai-harness-cli` 0.1.5.

`@tanstack/ai-harness` is a first-party agent loop with long-lived sessions. It is not a Cogwork
Harness. Cogwork uses no part of it: the package is not in `pnpm-workspace.yaml`.

This part does not repeat the three newer notes. It cites them as **N1**
(`tanstack-ai-harness-for-chat-and-workflows.md`), **N2** (`coding-cli-live-turn-tests.md`) and
**N3** (`tanstack-ai-live-turn-prototype.md`). N1 read 14 of the 46 guides in full. This part read
the intro and the headings of all 46, and more of the guides for inputs, tool runs, workers, usage
and the MCP server. Each "What it gives" cell is [D] from the named guide.

The column "CLI lead" is the result when a coding-agent adapter is the `adapter` of
`defineHarness`, on upstream `main`. N1 §2 ran that case with a fake `claude`. N3 changes three
rows for Claude Code (steer, approval, question), on a local branch only.

## 1. Sessions, inputs and turns

| Guide | What it gives | CLI lead | Area |
|---|---|---|---|
| `overview` | `defineHarness` (the `chat()` options plus agents, plugins, routing, turn), `createHarnessHost`, `host.open`, `session.send`. | Turn, stream, queue and cancel work [R N1 §2]. | CM, HI |
| `host-options` | Each option of the host. A local app needs none. | Yes. | CM |
| `inputs` | An `inputId` makes a retry safe. An input has an outcome. Send while a turn runs: queue, `steer`, `followUp`. Cancel or move a waiting message. Move a running tool call to the background. A typed answer from one turn. | Part. Ids, queue and cancel: yes. Steer: no, it starts a second CLI process after the turn [R N1 §2]. Background tool call: no, the engine runs no tools. | CM, HI |
| `turn-control` | Hooks for the end of a turn: send the model back to work, retry on another model, choose which waiting messages join, `overrides` for one prompt. | Part. A model override works [S N1 §2]. A join does not reach the CLI. The other hooks: not verified. | HI |
| `thread-settings` | Model, reasoning, instructions, tools, plugins and working folder for each thread; `models` names the choices. | Yes [S N1 §2]. | CM, HI |
| `sessions` | A session index: list, title, live status, rename, archive, remove, fork, revert, typed app data. | Part. The index works. Fork and revert change the transcript; the CLI memory stays [I N1 §2]. | CM, UI |
| `fork-and-reset` | Fork a thread at a message. Reset the model context with a handoff note. | Part. A fork starts the CLI from flattened text [I N1 §2]. | CM |
| `lifecycle` | Release handles, close idle sessions, cap open sessions, read a thread with no session, delete a thread. | Yes. | CM, SS |
| `usage` | Tokens and cost by thread, model, sender, run and plugin; `session.onUsage`; a budget check; the totals stay in the log. | Yes. It counts each CLI run and its cost [R N1 §2]. | LC |
| `compaction` | A durable compaction record in the session log. | No effect with `--resume` [S N1 §2]. | LC |
| `media` | Files with a prompt; a media store for each thread. | No. The coding-agent adapters send text only [S `P/ai-claude-code/src/messages/prompt.ts:9-19`]. | CM |

## 2. Durability, workers and the log

| Guide | What it gives | CLI lead | Area |
|---|---|---|---|
| `durable-sessions` | The next host continues a turn from the session log. One host owns a thread. A turn that fails each time stops after a limit. | Part. The turn runs again from its input, in a new CLI process [S, I N3 "Durability"]. | SS |
| `workers` | `createHarnessWorker` runs threads that no user has open. `host.submit` stores an input from any server. `session.schedule` runs an input at a time. `step.sleep` waits in a tool. | Submit and schedule: yes [I]. `step.sleep` needs a durable tool: no. | WM, SS |
| `tool-runs` | `session.runTool({ name, args })` runs one tool with no model turn, through middleware, the input check and `permissions()`. `meta` tags the trigger. `expose.tools` opens a tool to clients. | Yes. A scripted model replaces the adapter for this turn, so the engine runs the tool with middleware, `permissions()`, approvals and durable steps. The call id comes from the input id [S `P/ai-harness/src/tool-turn.ts:21-27`]. Not run. | WM, TO |
| `durable-tools` | `durableTool` and `step.run`: each side effect runs one time, also after a crash. | No on the bridge: `A durable tool call needs a tool call id.` [R N1 §2]. | TO |
| `waits` | A wait (`approval`, `question`, `sign-in`, `client-tool`, `human`) is in the log. Any server takes the answer. A wait can expire. | No for a bridged Tool and for a native CLI action [R N1 §2]. Only an MCP elicitation waits inside the process [S `P/ai-harness/src/commands.ts:50`]. | HI, CM |
| `session-log` | Your own records in the log, folded into the model context; a client can append; encryption. | Part. Records: yes. A fold into the context does not reach a resumed CLI [I]. | SS |
| `shared-logs` | A root thread and its child threads write one log. | Yes. | SS, WM |
| `deploy` | Places to run a harness; the known limits. | Yes. | SS |

## 3. Agents that direct agents

| Guide | What it gives | CLI lead | Area |
|---|---|---|---|
| `subagents` | Start typed agents from code: `run`, `start`, parallel or series, limits and budgets, a run tree. `send({ to })` messages a running agent. Background agents continue after a crash. A router sends a turn to an agent. `harnessAgent` calls a whole harness as a child. | Part. An agent can call `ctx.chat({ adapter })` with a coding-agent adapter [D N1 §2]. A message to a running agent joins at a model call, thus not inside a CLI turn [I]. A `harnessAgent` child waits in memory only [D `G/deploy.md`]. | TO, WM |
| `agents` | Named profiles with their own prompt, tools, model, rules and step limit, in code or Markdown files. | Part [I]. Prompt and model: yes. Tool rules and step limits: no. | WM |
| `handoffs` | Hand the conversation to another agent, a person or another harness. Only named data moves. | Not verified. | TO, WM |
| `coding-agents` | `codingAgents`: a lead model gets one tool for each coding CLI. Each CLI keeps its session. Plan mode sets the CLI flag. | The CLI is the delegate, not the lead [S N1 §3]. | TO |
| `goal` | A judge model checks a goal after each turn and starts the next turn. | Part [I]. The judge needs a provider key. | WM |

## 4. Tools, permissions and plugins

| Guide | What it gives | CLI lead | Area |
|---|---|---|---|
| `plugins` | `definePlugin`: tools, prompts, middleware, commands, settings, state; lifetimes `session`, `turn`, `host`. | Part. Prompts, state and commands: yes. Plugin tools go through the bridge [I]. | TO |
| `permissions` | `permissions()`: modes, rules for paths and commands, `always`. | No effect [R N1 §2]. | HI, TO |
| `coding-tools`, `coding-tools-backends` | `workspaceTools()`: read, edit, search, shell, web; backends, hooks after a write, a formatter. | Not necessary. The CLI has native tools. `workspaceTools` is a plugin only; `createWorkspaceTools` is not exported [S `P/ai-harness/src/first-party/coding/workspace.ts:1047`]. | none for a CLI |
| `coding-workspaces` | A workspace for each thread (`bind`), secrets out of commands, a shared folder, background jobs. | For the coding tools. | none for a CLI |
| `snapshots` | `snapshots()` saves the files at each model step in its own git repository. `/undo`, `/redo`, the diff of a step. | Part. One model step is the whole CLI turn. Files go back; the CLI memory stays [D, I N1 §2]. | GIT |
| `coding-agent` | A coding agent from first-party plugins: todo list, model picker, project instructions, titles, cost, `/compact`. | For a provider model. | none for a CLI |
| `skills` | `skills()`: skill folders, each skill is a `/<name>` command, live reload. | Part [I]. The CLI also reads its native skills. | TO |
| `mcp` | `mcp()`: servers by name, OAuth sign-in, tools with a prefix, ask-first rules, an answer to a server question. | Part [I]. Tools through the bridge. Ask-first and server questions: no. | TO |
| `code-mode`, `computer-use` | Code mode and a browser as plugins. | Not examined. | none |

## 5. Clients, UI and servers

| Guide | What it gives | CLI lead | Area |
|---|---|---|---|
| `connect` | `createHarnessHandler` (HTTP, SSE, WebSocket), `createHarnessClient`, cursors, `useChat` on `POST run`, `harnessText` (a harness as the model of another `chat()`). | Yes. | SS, UI |
| `protocol` | Each route, frame and `harness.*` event of protocol v2; a stdio worker. | Yes. | SS |
| `custom-ui` | `createSessionView`: one TanStack Store state with messages, tool calls, approvals, plugin state, actions and typed events. Marked `@experimental` [S N1 §1]. | Part. Live diffs come from `workspaceTools()` only [D `G/custom-ui.md` "Show live diffs"]. An approval from an adapter needs work in the view [S N3]. | UI |
| `cli` | `runCli`: line mode, `-p` for scripts and CI, NDJSON, `--serve`, `--acp`, `--mcp`. | Yes. | VT |
| `mcp-server` | `createHarnessMcpServer`: an MCP client can `chat`, `steer`, `cancel`, read waits, and run agents and commands, on stdio or HTTP. | It serves a session, not Workflows [I N1 §5]. | MCP |
| `acp` | `serveAcp`: the harness as an ACP v2 agent for an editor. Experimental [D `G/acp.md` "Known limits"]. | Yes. | none |

## 6. Users and credentials

| Guide | What it gives | Relation to Cogwork | Area |
|---|---|---|---|
| `access`, `shared-threads` | Users, tenants, members of a thread. | Multi-user is out of scope of the map. | none |
| `auth`, `provider-keys` | `oauthConnector`, `/connect`, a credential store for each user; provider keys for each user. | Conflict with machine-level Connections [S N1 §5]. | none |
| `plan-sign-in` | `codexPlanLogin()`, `grokBuildPlanLogin()`: sign in with a ChatGPT or SuperGrok plan through the vendor CLI. | Repeats Harness-owned authentication [S N1 §5]. | HI |

## 7. What this part adds to the three newer notes

- **Confirmed on `main` of 2026-12-03.** The only live wait is `'mcp-elicitation'`
  (`P/ai-harness/src/commands.ts:50`). No source file of `@tanstack/ai-harness` handles the
  `sandbox.approval` row [R `rg` in `P/ai-harness/src`: no match]. The Codex adapter still starts
  `codex exec` (`P/ai-codex/src/adapters/text.ts:244`).
- **Added.** `session.runTool` does not call the adapter of the harness, and it does not use the
  tool bridge. `host.submit` and `session.schedule` only store an input. A CLI lead does not limit
  these parts. They match "a Trigger starts work" and "a Tool with hooks and run-once".
- **Added.** Without `@tanstack/ai-harness`, plain `chat()` has a complete approval route for
  native CLI actions across two runs: the `sandbox.approval` row (part 4, §3).
