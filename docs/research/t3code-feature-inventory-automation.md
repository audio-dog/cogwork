# t3code feature inventory: automation, subagents, MCP servers, Skills, and secrets

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

"Agents with t3code MCP tools" means each provider that can use the MCP server that t3code puts in
the agent session. All three (Claude, Codex, Cursor SDK) declare `supportsMcpTools` (**read in
source**).

## Automation (16 features)

A t3code **workflow** is a TypeScript file that the server runs. A Cogwork **Workflow** is a document
of Triggers, Operations, and Transitions. The two share a name and a purpose, not a design.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| AU-01 | Scheduled tasks | Settings make a task: a prompt, a schedule (recurring or once), and a destination (new thread each run, one thread, or one thread with a new session). The person pauses, resumes, runs now, or deletes it. | all | `user/project-settings.md`; `web/components/settings/ScheduledTasksSettings.tsx` | Partial: a clock Trigger starts a Workflow (`eng/clock-source.ts`) | — |
| AU-02 | Webhook automations | A task runs when an HTTP request arrives. It has a URL that rotates, prompt placeholders, a signature check, filters, duplicate keys, and a deliveries log. | all | `user/project-settings.md`; `srv/scheduledTasks/webhookRoute.ts` | none. Trigger sources poll (`eng/trigger-source.ts`) | remote (a public URL needs the T3 Connect tunnel) |
| AU-03 | Automations of a thread **[S]** | A panel in the thread lists the scheduled tasks that send to this thread. | all | `web/components/chat/ThreadAutomationsPanel.tsx` | none | — |
| AU-04 | Agent schedules a task **[S]** | The agent makes, lists, runs, and deletes scheduled tasks with tools (`schedule_task`). | agents with t3code MCP tools | `srv/scheduledTasks/ScheduledTaskService.ts`; `srv/mcp/OrchestratorMcpService.ts` | none | — |
| AU-05 | Workflows (Labs) | TypeScript files in `~/.t3/workflows` chain agent steps, code steps, and questions to a person. Each step is saved, so a run continues after a restart. An agent can write the file with the `t3-workflows` skill. | all | `user/workflows.md`; `srv/workflows/WorkflowEngine.ts` | Workflow document with Operations and Transitions, edited in the app (`rend/components/workflow-editor.tsx`; `eng/workflow-run.ts`) | — |
| AU-06 | Workflows page | A page lists runs under Needs you, Running, and All. The person opens the agent threads, answers questions, resumes, cancels, and edits definitions. | all | `user/workflows.md`; `web/components/workflows/WorkflowsPage.tsx` | Workflows list and editor (`rend/components/workflows-list.tsx`); parks on the Attention tab | — |
| AU-07 | Workflow triggers | A workflow starts on an interval, at a time of day, on a webhook, or on a new issue or pull request. | all | `user/workflows.md`; `srv/workflows/triggers.ts` | Triggers from the issue tracker, source control, Granola, Slack, and the clock (`eng/trigger-source.ts`) | — |
| AU-08 | Workflow CLI | `t3 workflow start`, `list`, `show`, `resume`, `cancel`, `questions`, `signal`, `withdraw`, `hooks`, `store`. | all | `user/workflows.md`; `srv/cli/workflow.ts` | `cogwork workflow` (`cli/workflow-commands.ts`) | — |
| AU-09 | MCP server for outside agents | Claude Code, Codex, ChatGPT, or a bot connects to `/mcp` with OAuth. It reads projects and threads, and starts, messages, and stops threads up to the permission that the person grants. | any MCP client | `user/outside-agents.md`; `srv/mcp/McpHttpServer.ts` | none | remote for cloud assistants. A `localhost` client needs no relay |
| AU-10 | MCP events for bots | A bot polls, streams, or gets webhooks for turn, approval, and workflow events. | any MCP client | `user/outside-agents.md`; `srv/mcp/McpWebhookTransport.ts` | Partial: `WatchEvents` on the daemon RPC, for Cogwork clients only (`packages/contracts/src/rpc.ts`) | — |
| AU-11 | Setup dialog for another app | A palette command shows the steps to connect each app to the MCP server. | — | `user/outside-agents.md`; `web/components/mcp/UseInAnotherAppDialog.tsx` | none | — |
| AU-12 | CLI for threads | On the host: `t3 thread start`, `send`, `show`, `list`, with `--wait`, `--json`, `--worktree`, `--provider`, `--model`. | all | `user/outside-agents.md`; `srv/cli/thread.ts` | Partial: `cogwork runs`, `watch`, `cancel`, `hand-back`, `start-over` (`cli/run-commands.ts`). No command starts a conversation | — |
| AU-13 | CLI for the server and projects | `t3`, `t3 serve`, `t3 app <path>`, `t3 project add`, `t3 doctor`, `t3 update`. | — | `user/cli.md`; `srv/cli/server.ts` | `cogwork daemon`, `cogwork workspace`, `cogwork status` (`cli/daemon-commands.ts`) | — |
| AU-14 | Tools that control the app **[S]** | An agent in a thread makes and reads threads, updates projects, changes the theme, and changes MCP servers, through tools such as `create_threads`, `t3_thread_send`, `t3_project_update`, `t3_theme_set`. | agents with t3code MCP tools | `srv/mcp/OrchestratorMcpService.ts`; `srv/mcp/toolkits/project` | none. Engine tools serve a Workflow Run only (`eng/workflow-run-engine-tools.ts`) | — |
| AU-15 | Triage an issue | A palette command, or `t3 triage`, starts an agent with a playbook that reads the logs and drafts a bug report for t3code. | App: all. CLI: Claude Code, Codex, Antigravity | `user/triage.md`; `srv/cli/triage.ts` | none | — |
| AU-16 | Background service and keep awake | `t3 service install` runs the server with no window. A setting keeps the machine awake while an agent works. | — | `user/background-service.md`; `srv/background/KeepAwake.ts` | Partial: Close-to-hide keeps the engine alive; `cogwork daemon` is the headless host (`main/engine-supervisor.ts`) | — |

## Subagents and delegated tasks (7 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| SA-01 | Provider-native subagents | A subagent that the provider starts shows as a card and a read-only child thread. The person messages the parent. | Claude, Codex, Cursor SDK; also Antigravity, fx, Pi | `user/subagents.md`; `web/components/chat/ProviderSubagentBar.tsx` | Subagent events in the Run transcript, with a status badge (`rend/components/run-transcript.tsx`) | — |
| SA-02 | Delegated subagent (`delegate_task`) | The agent calls a t3code tool. A child thread starts with its own composer. The agent can select a different provider, model, or worktree. | agents with t3code MCP tools | `user/subagents.md`; `srv/mcp/delegatedTaskModes.ts` | Partial: the engine projects Subagent definitions to the Harness (`eng/subagent-runner.ts`). No child thread for a person | — |
| SA-03 | Agents view | An Agents list in the thread opens the timeline of each subagent, in the right panel or the main view. | all | `user/subagents.md`; `web/components/chat/NativeChildWorkDialog.tsx` | none | — |
| SA-04 | Stop subagents | Stop on the parent stops its delegated subagents. One subagent can stop alone **[S]**. | Close one subagent: Codex declares `canCloseSubagents` | `user/subagents.md`; `con/orchestrationV2.ts` (`subagent.stop`) | Partial: Cancel a Run stops all of it | — |
| SA-05 | Permission limit | A delegated subagent cannot have more permission than its parent. | all | `user/subagents.md`; `srv/mcp/delegatedTaskModes.ts` | none (no delegation) | — |
| SA-06 | Background work **[S]** | The thread stays in a waiting state while background tasks or monitors run. The person sees the list and cancels it. | Claude and Cursor SDK declare `supportsBackgroundWait` | `web/components/chat/BackgroundWorkDetails.tsx`; `con/orchestrationV2.ts` (`run.background-work-cancelled`) | none | — |
| SA-07 | Delegate to a linked machine | `delegate_task` starts the child thread on a second machine. | agents with t3code MCP tools | `user/subagents.md`; `con/peerLink.ts` | none | remote |

## MCP servers and Skills (6 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| MS-01 | Add MCP servers to agent sessions | There is no settings page. The person edits `mcpServers` in `settings.json`, or asks an agent to add a server. Each new session gets the servers. | Claude, Codex, Cursor SDK, OpenCode, ACP agents. Not Muse Code, Pi. OAuth config: Claude, Codex | `user/tools.md`; `con/settings.ts` | Customize: each MCP server has on / off and a configure dialog (`rend/components/mcp-facet.tsx`) | — |
| MS-02 | MCP servers for one project | A project adds a server, or turns a machine server off. | as MS-01 | `user/tools.md`; `con/settings.ts` | Partial: a `local:repo` MCP server is an offer that the person turns on (`apps/desktop/GLOSSARY-settings.md`) | — |
| MS-03 | Hide Skills | `disabledSkills` in `settings.json` hides Skills from the agents. | Claude, Codex, OpenCode | `user/tools.md`; `con/settings.ts` | none. A Skill has no setting. Customize shows Skills read-only (`rend/components/customize-list.tsx`) | — |
| MS-04 | t3code tools in each session | Each agent session gets the t3code MCP server, so the agent can use t3code tools. Turns continue when the server is not reachable. | all three | `internals/03_providers.md`; `srv/mcp/resolveAgentTools.ts` | The MCP server assembler gives a Run its MCP servers (`eng/run-plan-mcp.ts`) | — |
| MS-05 | Plugins of the provider | Claude plugins and Cursor plugins load from the config of the provider. t3code does not manage them. | Claude, Cursor SDK | `user/providers-claude.md`; `srv/provider/ClaudeProvider.ts` | Plugins: Cogwork installs and uninstalls its own Plugins (`rend/components/plugins-facet.tsx`) | — |
| MS-06 | Skills in the slash menu | A setting shows Skills in the `/` menu also. | as CO-11 | `user/composer.md`; `web/components/settings/SettingsPanels.tsx` | none | — |

## Secrets (5 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| SE-01 | Secret request card | The agent asks for a secret. A private card shows in the thread. The person types the value and clicks Save securely, or declines. The value is not in the history. | agents with t3code MCP tools (`request_secret`) | `user/secrets.md`; `web/components/chat/SecretRequestCard.tsx` | none | — |
| SE-02 | 1Password provider (preview) | Settings connect the 1Password CLI of the server machine. | — | `user/secrets.md`; `pkg/secret-provider-onepassword` | none | — |
| SE-03 | Secret references in settings | A credential field has a source picker: a literal value, or a 1Password reference (`op://…`) with a check button. | — | `user/secrets.md`; `web/components/settings/SecretSourceInput.tsx` | Partial: the Credential store holds the credentials of Connections (`eng/credential-store.ts`). No password manager | — |
| SE-04 | Sensitive environment variables | An environment variable of a provider instance can be marked sensitive, so the app hides it. | all | `user/install.md`; `web/components/settings/SecretInput.tsx` | none | — |
| SE-05 | Keys for MCP servers | A key that an agent saves for an MCP server goes to the secret store. `settings.json` shows it as redacted. | as MS-01 | `user/tools.md`; `srv/mcpServerSecrets.ts` | Partial: MCP configure dialog (`rend/components/mcp-configure-dialog.tsx`) | — |
