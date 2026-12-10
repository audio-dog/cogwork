# Audit: Automation, Subagents, MCP servers and Skills, Secrets

Old commit `cb0bdcc00b8b`, latest `61ee644f16f3`. **S** = read in source. **D** = read in docs. Paths are relative to `.repos/t3code`. "after" = added after the old commit. "missed" = in the old commit, but no row.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | When | Out of scope |
|---|---|---|---|---|---|---|
| MS-07 | Settings → Tools page | A page lists the MCP servers of the environment, each with an icon and a status. The person adds, edits, and removes a server: command or URL, arguments, headers or variables with a Secret mark, OAuth client. | Claude, Codex, Cursor SDK; also OpenCode, ACP agents. Not Muse Code, Pi | D `docs/user/tools.md`; S `apps/web/src/components/settings/ToolsSettingsPanel.tsx`, `McpServerDialog.tsx` | after | — |
| MS-08 | Found in your agents | The page lists the servers in the config files of Claude, Codex, Cursor SDK, Kiro, Antigravity, and fx. **Add** copies one to the t3code list. Written keys do not copy. t3code does not change those files. | as MS-07 | D `docs/user/tools.md`; S `apps/server/src/mcp/AgentMcpServers.ts` | after | — |
| MS-09 | MCP gateway (Labs) | A switch. t3code signs in to HTTP MCP servers, and agents reach them through t3code. Settings → Tools groups servers as Signed in, Needs sign-in, and Other, with Sign in, Sign out, and Check again. | All agents that get the servers. Off: only Claude and Codex use `oauth` | D `docs/user/tools.md`; S `apps/server/src/mcp/McpGateway.ts`, `packages/contracts/src/settings.ts` (`mcpGatewayEnabled`) | after | — |
| SA-08 | Subagents tab | A tab in the right panel shows a tree of subagents with status and time. The person opens one, stops one, or stops a workflow. The tab opens automatically when proactive panels are on. | all | D `docs/user/thread-sidebar.md`; S `apps/web/src/components/chat/ThreadSubagentsPanel.tsx` | after | — |
| SA-09 | Background work that needs the person | The agent marks a background wait that only a person can end (a sign-in link). The thread asks for input, not Working. The wake stays automatic. | Claude, Cursor SDK; also OpenCode v2. Not Codex. An ACP agent that holds the turn refuses it | S `packages/shared/src/orchestrationV2PendingBackgroundWork.ts`; `apps/server/src/mcp/toolkits/orchestrator/tools.ts` (`needsUserAction`) | after | — |
| SA-10 | Claude workflow in the thread | A native Claude workflow shows as phases with member agents. The person, or the agent (`t3_workflow_stop`), stops the entire workflow. | Claude | S `apps/web/src/components/chat/ThreadLineageWorkflowRow.tsx`; `packages/contracts/src/orchestrationV2.ts` (`OrchestrationV2StopWorkflowInput`) | missed | — |
| SA-11 | Lineage section | Thread details list the parent agent, child agents, Previous agents, and side chats, with Stop subagent, Merge back, and Disconnect agent session. | all | S `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` | missed | — |
| AU-17 | Structured output from a thread | `t3 thread start` or `send` with `--output-schema <file>` gives a JSON Schema. The agent returns data with `t3_submit_output`. `--wait --json` prints it. | agents with t3code MCP tools | S `apps/server/src/cli/thread.ts`; `apps/server/src/mcp/toolkits/thread/tools.ts` | missed | — |
| AU-18 | Agent organizes thread groups (Labs) | The agent puts threads in groups (`t3_thread_group`). A thread that an agent starts joins the group of its parent. | agents with t3code MCP tools | D `docs/user/thread-sidebar.md`; S `apps/server/src/mcp/spawnGroup.ts` | after | — |
| AU-19 | Agent message shown exactly | The agent shows a Markdown message in the thread during the turn (`send_to_user`). | agents with t3code MCP tools | S `apps/server/src/mcp/toolkits/message/tools.ts` | missed | — |
| AU-20 | Force stop from an outside client | An outside MCP client force stops a run that ignored Stop (`t3_thread_force_stop`). | any MCP client | S `apps/server/src/mcp/toolkits/orchestrator/tools.ts` | after | — |
| CF-01 | Custom frontend (desktop) | **View → Use Custom Frontend…**. The person pastes a dev server URL (live edits) or a build folder (reload on change), then **Trust and Use**. The device remembers it. Servers and agents continue. | — | D `docs/user/custom-frontends.md`; S `apps/desktop/src/app/DesktopCustomFrontend.ts`, `apps/desktop/src/window/DesktopFrontendPicker.ts` | after | — |
| CF-02 | Restore and recovery | **View → Restore Bundled Frontend**. The error page and the crash screen have Try again and Use bundled frontend. The window reloads when the source returns. Startup uses the bundled frontend if the source is missing or its identity changed. | — | D same doc; S `apps/desktop/src/window/DesktopFrontendPages.ts`, `DesktopApplicationMenu.ts` | after | — |
| CF-03 | Fork procedures | The doc gives a prompt for an agent to show its UI edits live, the steps to build a fork, and a prompt for an agent to rebase the fork on the tag of the installed version. | — | D only | after | — |
| CF-04 | Dev server on a second machine | The person pastes a Tailscale or LAN URL and compares a fingerprint. | — | D only | after | remote access and hosting |
| CF-05 | T3 Connect sign-in with a custom frontend | The sign-in stays when the frontend changes. | — | D only | after | remote access and hosting |

"CF" is a proposed new area. No area of the index fits `custom-frontends.md`.

## 2. Changed rows

- **AU-01** Behaviour. A task whose thread moved to a different machine is disabled. A fresh-session run is skipped while the previous run waits on background work. After a missed fixed-time slot, a later slot that is on time runs. S `apps/server/src/scheduledTasks/ScheduledTaskService.ts`, `Schedule.ts`.
- **AU-06** The page is new. **Needs you** is a queue of questions: a number, then Enter, answers one and moves to the next. **All runs** lists runs. Filters: text, workflow, kind of question, order, skipped runs. A run shows progress, "may be stalled", and linked items (`L`). `J` and `K` move. D `docs/user/workflows.md`; S `apps/web/src/components/workflows/WorkflowInbox.tsx` (new; `WorkflowRunsView.tsx` is removed).
- **AU-08** `t3 workflow list --limit --before` gives pages. `signal` says "Already delivered" for a repeat. S `apps/server/src/cli/workflow.ts`.
- **AU-12** `t3 thread list` shows `needs input`. `t3 thread send` answers the pending question, if there is only one. D `docs/user/outside-agents.md`; S `apps/server/src/cli/thread.ts`. The row omits `--option`, `--title`, `--branch`, `--project`.
- **AU-13** New: `t3 environment name` (`--reset`). `t3 doctor` names a settings file that it cannot read. My part has no row for `t3 feedback`, `t3 uninstall`, `t3 policy`, `t3 project remove` and `rename` (all in the old commit). D `docs/user/cli.md`; S `apps/server/src/cli/`.
- **AU-14** New tool `t3_thread_group` (AU-18). `t3_project_create` and `t3_project_update` take `defaultModelSelection`. S `apps/server/src/mcp/toolkits/project/tools.ts`.
- **AU-16** `t3 service protect` (Linux, protection from the OOM killer) has no row. It is in the old docs. The notice text is now "Low on memory". D `docs/user/background-service.md`.
- **SA-03** On web and desktop the list is now **Lineage** and the Subagents tab. **Agents** is the mobile button. D `docs/user/thread-sidebar.md`.
- **SA-04** Stop for one subagent shows for a delegated subagent on each provider, and for a Claude workflow. A provider-native subagent has none. The web code does not read `canCloseSubagents`. S `packages/client-runtime/src/state/threadSubagents.ts`.
- **SA-06** See SA-09. `supportsBackgroundWait` is true for Claude, Cursor SDK, Antigravity, and OpenCode v2 at the two commits. The Details button hides when it only repeats the line. S `apps/web/src/components/chat/BackgroundWorkDetails.tsx`.
- **SA-07** A remote task can be queued (`delegated_task.remote.start`). A policy that locks `linkedEnvironmentsEnabled` to false disables the links. S `packages/contracts/src/orchestrationV2.ts`; D `docs/user/managed-policy.md`.
- **MS-01** A settings page exists now (MS-07). An ACP agent with no URL support gets the servers that the gateway signed in to. D `docs/user/tools.md`.
- **MS-02** Settings → Tools does not edit one project ("Select All projects"). One project stays in the file or through an agent. S `ToolsSettingsPanel.tsx`.
- **MS-04** The second Codex server `t3-code-direct` now lists only `t3_thread_wait` and `delegate_task`. S `packages/provider-core/src/server/mcpSession.ts`. I did not check the old list.
- **MS-06** The default is on. S `packages/contracts/src/settings.ts` (`showSkillsInSlashMenu`).
- **SE-01** Details that the row omits (two commits): a maximum of 8 fields in one card, a button for a sign-in page, delivery as a one-use reference or as a file deleted after 24 hours, a 10-minute default timeout. S `packages/contracts/src/orchestratorMcp.ts`.
- **SE-02** The row omits the two setups for headless servers: a 1Password service account and 1Password Connect. D `docs/user/secrets-1password-*.md`.
- **SE-05** A value with the Secret mark in Settings → Tools goes to the secret store. Header values and OAuth client secrets typed in the file move there at the next settings save. D `docs/user/tools.md`.
- **Other parts.** AQ-09: the sign-in notice has **Don't ask again** (`dismissedMcpSignIns`). CO-11: Claude lists Skills synced from claude.ai (`anthropic-skills:`). S `apps/web/src/components/chat/McpSignInAction.tsx`, `apps/server/src/provider/Drivers/ClaudeSkills.ts`.

## 3. Rows that are wrong or that I could not confirm

- **MS-01**: "There is no settings page" is wrong at the latest commit.
- **SA-04**: the Agents column (`canCloseSubagents`, Codex) does not agree with the web code. See section 2.
- **SA-06**: the Agents column omits Antigravity and OpenCode v2.
- **AU-04**: `run_scheduled_task_now` is in `apps/server/src/mcp/toolkits/thread/tools.ts`, not in the cited file.
- **AU-05, AU-14**: an agent in a thread does not get `t3_workflow`. Only outside clients and the CLI get it (S `apps/server/src/mcp/toolkits/workflow/tools.ts`, `hiddenFromThreads`).
- **Not examined again** (no user-facing diff found): AU-02, AU-03, AU-07, AU-09, AU-10, AU-11, AU-15, SA-01, SA-02, SA-05, MS-03, MS-05, SE-03, SE-04.

## 4. Open items of the inventory that I resolved

- Notes section 9 ("t3code has no settings page" for MCP servers) is false now.
- `ThreadRelationshipsControl.tsx` ("saw and did not open") holds the Lineage section (SA-11).
- SA-04, source-only part: the Stop subagent button exists in Lineage and in the Subagents tab.

## 5. Coverage statement

- **Read fully:** my part file, the brief, the index sections, and the docs `custom-frontends`, `workflows`, `subagents`, `outside-agents`, `tools`, the three `secrets*`, `background-service`, `cli`, with their diffs.
- **Read as diff:** each `toolkits/*/tools.ts`, `McpHttpServer.ts`, `McpInvocationContext.ts`, `OrchestratorMcpService.ts`, `scheduledTasks/`, the CLI files for thread, workflow, project, triage, environment, the contracts `settings.ts`, `agentTools.ts`, `orchestratorMcp.ts`, `workflow.ts`, `orchestrationV2PendingBackgroundWork.ts`, the Labs panel, the Skills drivers.
- **Read by UI strings and comments only:** `ToolsSettingsPanel.tsx`, `McpServerDialog.tsx`, `WorkflowInbox.tsx`, `ThreadSubagentsPanel.tsx`, `McpGateway.ts`, `AgentMcpServers.ts`.
- **Not read:** `McpClientOAuth.ts`, `McpSignIn.ts`, the `WorkflowEngine.ts` and `WorkflowStore.ts` diffs, the desktop custom frontend code (file names and menu strings only), the provider adapters, `apps/mobile`, the tests. In `orchestrationV2.ts`, only the diff lines for my areas.
- I did not run t3code. I compared the two trees, not the commit history.

## 6. MCP tools that t3code registers at the latest commit

102 names. 99 can show in an agent session. New: `t3_thread_group`, `t3_thread_force_stop`. Removed: none. S `apps/server/src/mcp/toolkits/*/tools.ts`, `McpHttpServer.ts`, `McpToolExposure.ts`.

**orchestrator**
- `orchestrator_capabilities` — lists providers, models, options, and modes for delegation.
- `delegate_task` — starts one child agent.
- `task_status` — reads one delegated task and its result.
- `task_cancel` — stops one delegated task.
- `t3_workflow_stop` — stops a Claude workflow in a thread.
- `t3_background_wait` — keeps the thread Working for background shells and Monitors. Only with background wait. New input `needsUserAction`.
- `schedule_task` — makes or changes a scheduled task.
- `list_scheduled_tasks` — lists scheduled tasks.
- `delete_scheduled_task` — deletes a scheduled task.
- `request_secret` — asks the person for a secret in a private card.
- `create_threads` — makes top-level threads in this checkout.
- `t3_thread_list` — lists threads.
- `t3_thread_read` — reads the messages or the activity of a thread.
- `t3_thread_update` — renames a thread.
- `t3_thread_send` — sends a message: start, steer, queue, or restart.
- `t3_thread_wait` — waits for a run.
- `t3_thread_interrupt` — interrupts the running turn.
- `t3_thread_handoff` — asks to move this thread to a linked machine. Links on.
- `t3_environment_links` — lists linked machines. Links on.
- `t3_environment_link` — asks the person to link a machine. Links on.
- `t3_environment_unlink` — removes a link. Links on.

**thread**
- `t3_thread_search` — searches threads.
- `t3_thread_configure` — reads or sets provider, model, and options.
- `t3_thread_transfer` — forks, merges back, reads transfer status.
- `t3_thread_organize` — pins, snoozes, settles, archives, marks unread.
- `t3_thread_group` — **new**. Groups or ungroups a thread. Thread groups on.
- `t3_pending_request` — lists, reads, and answers pending questions.
- `t3_queue` — lists, edits, cancels, reorders, and steers queued messages.
- `t3_submit_output` — returns the result of the turn as JSON.
- `run_scheduled_task_now` — runs one scheduled task now.

**project**
- `t3_project_list` — lists projects.
- `t3_project_read` — reads one project and its scripts.
- `t3_project_create` — registers or makes a project folder.
- `t3_project_update` — changes project settings.
- `t3_project_delete` — deletes a project.
- `t3_project_clone` — clones a repository.
- `t3_thread_launch` — makes one thread in its workspace and starts it.

**environment**
- `t3_environment_read` — reads identity, preferences, and machine load.
- `t3_environment_preferences_update` — changes preferences.
- `t3_mcp_servers_read` — lists the MCP servers that agents get.
- `t3_mcp_server_update` — adds, replaces, or removes an MCP server.

**theme**
- `t3_theme_read` — reads themes and the style guide.
- `t3_theme_set` — publishes or selects a theme.

**attachment**
- `t3_attachment_prepare_upload` — gets an upload URL.
- `t3_attachment_discard` — discards a pending upload.
- `t3_thread_send_attachments` — sends uploads as a message.

**worktree**
- `t3_worktree_handoff` — moves this thread to a new worktree.
- `t3_worktree_status` — reports the worktree of this thread.
- `t3_worktree_list` — lists branches and checkout paths.

**preview** and **previewControls**
- `preview_status` — reports tab state.
- `preview_open` — opens a preview tab.
- `preview_dialog` — answers a page dialog.
- `preview_navigate` — goes to a URL or a dev server port.
- `preview_resize` — changes the tab size.
- `preview_set_appearance` — sets light or dark.
- `preview_snapshot` — reads page state and elements; optional screenshot.
- `preview_act` — clicks, types, selects, drags, uploads, scrolls.
- `preview_evaluate` — runs JavaScript in the page.
- `preview_wait_for` — waits for conditions.
- `preview_recording_start` — starts a recording.
- `preview_recording_stop` — stops it and returns the file.
- `t3_preview_list` — lists the preview tabs of the thread.
- `t3_preview_close` — closes a tab that the thread owns.

**device**
- `device_list` — lists simulators and emulators.
- `device_open` — opens one in the Device panel.
- `device_screenshot` — gets a screen image.
- `device_close` — removes a device from the panel.

**html**
- `html_preview` — checks HTML and returns an image.
- `html_render` — shows an HTML page in the thread.

**message**
- `send_to_user` — shows a Markdown message exactly as written.

**issues**
- `list_issues` — lists issues.
- `read_issue` — reads an issue.
- `create_issue` — files an issue.
- `comment_on_issue` — posts a comment.
- `set_issue_state` — moves an issue to a state.
- `link_issue` — links an issue to a thread.
- `unlink_issue` — removes the link.
- `list_thread_issues` — lists the issues of a thread.

**pullRequests** (the last nine need a source control host)
- `link_pull_request` — links a PR to the thread.
- `link_pull_requests` — links many PRs.
- `unlink_pull_request` — removes one link.
- `unlink_pull_requests` — removes links by state.
- `list_thread_pull_requests` — lists the PRs of a thread.
- `watch_pull_request` — watches a PR and wakes the agent. Not for subagents.
- `unwatch_pull_request` — stops the watch. Not for subagents.
- `write_pull_request_guides` — writes review guides.
- `read_pull_request_guide` — reads a review guide.
- `pull_request_read` — reads state and checks.
- `pull_request_list` — lists PRs of the repository.
- `pull_request_create` — pushes the branch and opens a PR.
- `pull_request_update` — edits, closes, reopens, sets ready.
- `pull_request_respond` — replies to or resolves a review thread.
- `pull_request_review` — submits a review.
- `pull_request_merge` — merges a PR.
- `ci_logs` — reads failing check logs.
- `ci_rerun` — runs failing checks again.

**feedback**
- `t3_feedback` — sends feedback to the t3code team. Agent feedback on.

**toolSearch** (only sessions that defer tools, such as ACP agents. Not Claude, Codex, Cursor SDK)
- `tool_search` — finds and loads t3code tools.
- `tool_call` — calls a found tool by name.

**Registered, but not shown to an agent in a thread**
- `t3_workflow` — starts and controls workflow runs. Outside clients and the CLI.
- `t3_thread_force_stop` — **new**. Force stops a run. Outside clients.
- `t3_thread_import` — continues a thread from a linked machine. Linked machines only.
