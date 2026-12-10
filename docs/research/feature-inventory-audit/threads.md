# Audit: Threads and sidebar (TH), Projects and Workspaces (PJ)

Paths use the prefixes of the inventory index (`web/`, `con/`, `srv/`, `desk/`, `pkg/`, `user/`). I did not run t3code. "Added" means after commit `cb0bdcc00b8b`. "Missed" means the feature was in the old commit also.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | Added or missed | Out of scope |
|---|---|---|---|---|---|---|
| TH-33 | Thread groups (beta) | A Labs switch for each machine, off by default. The person puts threads in a named group from the thread menu, by drag, or for many selected threads. The group heading collapses and has a menu: new thread in group, rename, ungroup, pin, settle, snooze, wake. | — | **docs** `user/thread-sidebar.md`; **source** `con/orchestrationV2.ts` (`thread.group.set`), `con/settings.ts` (`threadGroupsEnabled`), `web/components/sidebar/SidebarThreadGroup.tsx` | Added | — (a group across machines needs remote access) |
| TH-34 | Groups by an agent | A thread that an agent starts joins the group of its parent. A fork joins the group of its source. An agent adds or removes threads with `t3_thread_group`. | Agents with t3code MCP tools. Not checked for each driver | **docs** same; **source** `srv/mcp/toolkits/thread/tools.ts`, `srv/mcp/spawnGroup.ts` | Added | — |
| TH-35 | Thread pop-out window (beta) | Desktop only. A Labs switch, then "Pop out into window" in the thread menu. The window has the chat and the composer only. "Return to main window" brings it back. | — | **docs** same; **source** `web/threadPopoutStore.ts`, `desk/ipc/methods/window.ts`, `con/settings.ts` (`threadPopoutWindowsEnabled`) | Added | — |
| TH-36 | Send and go to next thread | In an idle thread, `mod+Enter` sends and opens the next thread of the list. After the last thread, a new thread opens. | all | **docs** `user/thread-sidebar.md`, `user/keybindings.md`; **source** `con/keybindings.ts` (`composer.sendAndNextThread`), `web/advanceToNextThread.ts` | Added | — |
| TH-37 | Ask in side chat about a passage | The person selects text in a reply and clicks "Ask in side chat". A side chat opens with the quote in its composer. Nothing sends. | as TH-27 | **docs** same; **source** `web/components/chat/AssistantSelectionToolbar.tsx` | Added | — |
| TH-38 | Search field in the sidebar | A Search field above the thread list finds threads by title, branch, pull request, and message text. A history button lists recent searches and clears them. | — | **source** `web/components/sidebar/SidebarThreadHeader.tsx`, `web/searchQueryHistoryStore.ts` | Field: missed. Recent searches: added | — |
| TH-39 | Project filter in the sidebar | A Projects button filters the thread list to one project. `Shift`-click selects more. The thread menu has "Filter by <project>" and "Show all projects". | — | **source** `web/components/sidebar/SidebarProjectScopeMenu.tsx`, `web/components/threadActionMenu.logic.ts` | Missed | — |
| TH-40 | Sidebar thread row layout | Settings → Appearance → "Sidebar thread rows". The person drags items (title, project, machine, branch, terminals, pull request, issues, agents, subagents, time) to one of three lines or hides them, and sets the row height. | — | **source** `web/components/settings/SidebarRowLayoutRow.tsx`, `pkg/client-runtime/src/threadRowLayout.ts` | Missed | — |
| TH-41 | Sidebar links setting | A setting hides the Pull requests, Issues, and Usage links of the sidebar. | — | **source** `web/components/settings/SidebarNavigationSettings.tsx` | Added | — |
| TH-42 | Lineage | A row in the thread details lists related threads: parent, forks, subagents, side chats, earlier agents. A click opens one. | — | **source** `web/components/chat/ThreadRelationshipsControl.tsx`, `web/components/chat/threadDetailsItems.ts` | Missed (near SA-03) | — |
| TH-43 | Merge a fork back | In a fork, "Merge back to <parent>" puts the conversation of the fork into the source thread. An agent does it with `t3_thread_transfer`. | Not checked for each agent | **source** same file; `con/orchestrationV2.ts` (`thread.merge_back`) | Missed. GI-12 names `merge_back` as a worktree action | — |
| TH-44 | Confirmation settings | Switches: confirm before unpin, archive, or delete of a thread, and before close of a terminal. | — | **source** `con/settings.ts` (`confirmThreadDelete` and three more), `web/components/settings/SettingsPanels.tsx` | Missed | — |
| TH-45 | Settle and snooze while offline | The action waits locally ("Pending", "Waiting to sync") and syncs on reconnect. | — | **docs** `user/thread-sidebar.md`; **source** `web/connection/threadTriageOutboxStore.ts` | Missed | — |
| PJ-13 | Remove a project | Settings → Projects → Danger removes the project entry and its threads. Files stay. One checkout can be removed alone. Also `t3 project remove` and the `t3_project_delete` tool. | — | **source** `web/components/settings/ProjectSettingsPanel.tsx`, `srv/cli/project.ts`, `srv/mcp/toolkits/project/tools.ts` | Missed | — |
| PJ-14 | Rename a project | A name field in the project settings. Also `t3 project rename`. | — | **source** same files | Missed | — |
| PJ-15 | Project grouping | A setting, and a rule for each project: group by repository, group by repository path, or keep separate. | — | **source** `web/sidebarProjectGrouping.ts`, `con/settings.ts` (`sidebarProjectGroupingMode`) | Missed | — |
| PJ-16 | Project order | A setting orders projects in the pickers: last update, creation, or manual. | — | **source** `con/settings.ts` (`SidebarProjectSortOrder`), `SettingsPanels.tsx` (`project-order`) | Missed | — |
| PJ-17 | Fallback model | A model for new threads when the provider of the default model is out of usage. A project can override it. | all | **source** `web/components/settings/ProjectDefaultsSettings.tsx` | Missed | — |
| PJ-18 | New-project settings | A base folder for the Add Project browser, and "Clone into host folders" (`host/owner/repo`, as ghq). | — | **source** `SettingsPanels.tsx` (`add-project-starts-in`, `ghq-clone-layout`) | Missed | — |
| PJ-19 | Add a project to another machine | A dialog clones the project on a second machine and can copy ignored files. | — | **source** `web/components/AddProjectToMachineDialog.tsx` | Missed | remote access and hosting |

## 2. Changed rows

- **TH-10, TH-13.** Manual order in Active now works while the Working section is on. A thread that returns from Working goes to the top. Threads in a group stay with their group. **Docs** `user/thread-sidebar.md`; **source** `con/orchestrationV2.ts` (`activeOrderAt`).
- **TH-14.** The switch is now on mobile also (**docs**). A sub-switch "Two-line folder rows" is in the old commit also (**source** `web/components/settings/LabsSettingsPanel.tsx`).
- **TH-15.** Settle of the open thread opens the next thread. Not in the row; in the old commit also. **Source** `web/settleAndAdvance.ts`.
- **TH-22.** A selection of threads can now join a group (**docs**).
- **TH-23.** An agent can mark a wait as one that needs the person, for example a sign-in link. The thread then asks for input and does not show Working. **Source** `con/orchestrationV2.ts` (`needsUserAction`), `srv/orchestration-v2/ThreadManagementService.ts`. The server refuses this for adapters that set `holdsTurnForBackgroundWait`. Only `pkg/provider-acp` sets it, so Claude, Codex, and Cursor SDK are not refused.
- **TH-24.** The card also has Repositories, Automations, Lineage, Side chats, and Machine load (off by default). **Source** `web/components/chat/threadDetailsItems.ts`. New: the pull request and issue sections keep their open state for each thread (`web/threadDetailsExpandedStore.ts`).
- **TH-25.** New tab kind Subagents. New tab action "Keep open" for a file preview tab. **Source** `web/components/RightPanelTabs.tsx`; **docs** `user/thread-sidebar.md`.
- **TH-31.** Text change only: "Low on memory".
- **PJ-12.** Import sources are Claude, Codex, and Pi. Cursor SDK is not a source. **Source** `srv/project/AgentSessionScanner.ts`. Later import is at Settings → Projects → "Import projects and their threads" (**docs** `user/welcome-page.md`).
- **PS-02, PS-03** (not my area; from `user/welcome-page.md`). Setup is now numbered steps (Install, Sign in, Paste the code) and "Set up all". Claude Code, Codex, and Antigravity are always first and are the only guided agents. Cursor SDK is not guided. **Source** `web/onboarding/welcomePage.logic.ts` (`FIRST_CLASS_AGENT_DRIVERS`).
- **AU-12, AU-14** (not my area). `t3 thread send` now answers a pending question. `t3_project_create` and `t3_project_update` now set a default model. **Source** `srv/cli/thread.ts`, `srv/mcp/toolkits/project/tools.ts`.

## 3. Rows that are wrong or that I could not confirm

- I found no row that is wrong. Each code path of the 44 rows exists at the latest commit.
- **TH-28.** Confirmed for Cursor SDK: "Cursor Agent SDK does not expose native agent forks" (`pkg/provider-cursor/src/server/adapter.ts`).
- **TH-31.** I did not confirm in source that force stop is for Linux only. The docs heading says Linux.
- **PJ-12.** "ACP agents have List sessions" is not in `user/welcome-page.md`. `web/components/settings/AcpSessionManagementSection.tsx` exists. I did not read it.
- **TH-43.** I did not confirm which agents can receive a merge back.
- **PJ-03.** `ProjectCloneStartInput` has a new `subdirectory` field. I did not find a control for it.
- `sidebarThreadSortOrder` (update or creation time) is a setting. I found no control that changes it.

## 4. Open items of the inventory that I resolved

- `ThreadRelationshipsControl.tsx`: it is Lineage and merge back (TH-42, TH-43).
- `ThreadDetailsMachineLoad.tsx`: it is the Machine load row of the thread details (TH-24).
- `ChatCanvas.tsx`: I read the first 30 lines only. They are layout code.
- "New thread in this worktree" (GI-03) is still not exact text in `apps/web/src`. The thread menu has "New thread on <branch>". It starts a thread with the branch and the worktree path of that thread (`web/hooks/useThreadActionMenu.ts`).
- The "declared is not reachable" items stay true. `apps/web/src` does not send `thread.tag.set`, `queued-run.reorder`, or `thread.tool-overrides.set`.

## 5. Coverage statement

**Read in full:** the part file, the index, the notes file; `docs/user/` thread-sidebar, welcome-page, multi-repo-projects, project-settings, t3-json, thread-migration, triage, keyboard-focus; the full diff of `con/orchestrationV2.ts`; `threadActionMenu.logic.ts`; `SidebarProjectScopeMenu.tsx`; `SidebarThreadHeader.tsx`; `SidebarNavigationSettings.tsx`; `srv/mcp/toolkits/thread/tools.ts`.

**Read as a diff or by search:** `Sidebar.tsx` and `Sidebar.logic.ts` (comments and UI text only), `con/settings.ts`, `con/keybindings.ts`, `con/projectClone.ts`, the project settings panels (UI text of both commits compared), `LabsSettingsPanel.tsx`, `RightPanelTabs.tsx`, `srv/cli/project.ts`, `srv/cli/thread.ts`, and the diff stat of `apps/desktop/src`, `apps/server/src`, and `pkg/client-runtime`.

**Not read:**
- `apps/mobile`.
- `srv/mcp/toolkits/project/handlers.ts` (704 lines changed).
- `pkg/client-runtime/src/state/threadListV2.ts`, `threadOrder.ts`, and `threadSelection.ts` (new files).
- `ThreadGroupDialog.tsx` and `ThreadPopoutHost.tsx` in full.
- `ThreadSubagentsPanel.tsx`.
- `WelcomeAgentSetup.tsx`.
- `srv/orchestration-v2/ProjectionStore.ts`.
- Tests.
- `docs/internals`.

The Sidebar comparison used UI text, so a change of behaviour with no text change is possibly not in this report.
