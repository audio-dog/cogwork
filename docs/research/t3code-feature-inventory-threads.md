# t3code feature inventory: threads and sidebar

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

Cogwork has no thread today. A Trigger starts a Run, and a person reads the Run in an Item tab. The
Feed "stays mission-control; there is no chat-first home" (`apps/desktop/GLOSSARY-surfaces.md`). Thus
most rows below have "none" or a partial equivalent.

## Threads and sidebar (32 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| TH-01 | New thread | A button or shortcut opens a draft. The person selects a project when more than one is open. | all | `user/thread-sidebar.md`; `web/routes/_chat.new.tsx` | none. A Trigger starts a Run (`eng/scheduler.ts`) | — |
| TH-02 | Thread without a project | `mod+alt+n` starts a thread in a scratch folder. Git controls are hidden. | all | `user/thread-sidebar.md`; `web/hooks/useScratchProject.ts` | Partial: an Operation with no Workspace gets a scratch directory (`packages/contracts/GLOSSARY-operations.md`) | — |
| TH-03 | Turn into project | The thread menu makes the scratch folder a project. | all | `user/thread-sidebar.md`; `web/components/threadActionMenu.logic.ts` | none | — |
| TH-04 | Start in the background | `Cmd/Ctrl+Enter` sends the new thread and opens a new draft with the same settings. | all | `user/thread-sidebar.md`; `con/keybindings.ts` (`composer.sendBackground`) | none | — |
| TH-05 | Same prompt, many models | The person `Shift`-clicks models. One thread and one worktree start for each model. | all | `user/thread-sidebar.md`; `web/components/chat/useMultipleModelSend.ts` | none | — |
| TH-06 | Move thread to a project | The menu moves an idle thread. The next message runs in the new folder. | all | `user/thread-sidebar.md`; `con/orchestrationV2.ts` (`thread.workspace.move`) | none | — |
| TH-07 | Missing folder recovery | A turn fails because its folder is gone. The thread shows Check again, Change project folder, Continue without project. | all | `user/thread-sidebar.md`; `web/components/chat/ThreadWorkspaceDialog.tsx` | Partial: `worktree-blocked` Park reason; Re-bind of a Workspace path (`packages/contracts/src/rpc.ts`, `RebindWorkspace`) | — |
| TH-08 | Sidebar sections | Threads are in Pinned, Active, Working, Snoozed, and Settled groups. | all | `user/thread-sidebar.md`; `web/components/Sidebar.tsx` | Partial: the Feed has live, queued, Waiting, and done groups (`rend/components/feed.tsx`) | — |
| TH-09 | Resize or hide the sidebar | The person drags the edge. A handle brings the sidebar back. | all | `user/thread-sidebar.md`; `web/components/threadSidebarWidth.ts` | Sidebar resize (`rend/components/sidebar-resize.tsx`) | — |
| TH-10 | Pin and reorder | The person pins a thread and drags threads between groups. The order syncs. | all | `user/thread-sidebar.md`; `web/components/Sidebar.drag.ts` | none. Side panel tabs are user-ordered (`rend/store/right-panel.ts`) | — |
| TH-11 | Undo for sidebar actions | A 5-second Undo toast follows unpin, settle, snooze, archive, and discard draft. | all | `user/thread-sidebar.md`; `web/components/sidebar/SidebarThreadUndoNotice.tsx` | none | — |
| TH-12 | Rename and regenerate title | `F2` renames. The menu makes a new title with the text generation model. | all | `user/thread-sidebar.md`; `con/threadTitle.ts` | none. An Item tab has the Work item id as its title | — |
| TH-13 | Working section (beta) | Threads that run or wait on background work move to a Working group. | all | `user/thread-sidebar.md`; `web/components/settings/SettingsPanels.tsx` | Partial: the Feed live group (`rend/components/feed.tsx`) | — |
| TH-14 | Group threads by project (Labs) | Active threads show in project folders that collapse. | all | `user/thread-sidebar.md`; `web/sidebarProjectGrouping.ts` | Partial: Workspace filter (`rend/components/nav-sidebar.tsx`) | — |
| TH-15 | Settle and un-settle | "Done for now". The thread moves to Settled. A new message makes it active again. | all | `user/thread-sidebar.md`; `con/orchestrationV2.ts` (`thread.settle`) | none. Nearest: the done ledger in the Feed | — |
| TH-16 | Snooze | The person hides a thread until a time. Presets, a custom time, and Wake are available. It wakes early on an approval, a question, or an error. | all | `user/thread-sidebar.md`; `web/components/CustomSnoozeDialog.tsx` | none | — |
| TH-17 | Archive | The thread leaves the sidebar and search. Settings has an Archive list. | all | `user/thread-sidebar.md`; `web/components/settings/ArchivedThreadsPanel.tsx` | none | — |
| TH-18 | Delete thread **[S]** | The menu deletes a thread. | all | `web/hooks/useThreadActions.ts` | Partial: Start over deletes the records of a Work item (`rend/components/start-over-dialog.tsx`) | — |
| TH-19 | Automatic settlement | The server settles a thread after 7 days with no activity, or when its pull request merges or closes. One thread can be exempt. | all | `user/thread-sidebar.md`; `con/orchestrationV2.ts` (`thread.auto-settle.set`) | none | — |
| TH-20 | Drag to settle a range | The person drags from one Settle button across more threads. | all | `user/thread-sidebar.md`; `web/components/Sidebar.drag.ts` | none | — |
| TH-21 | Mark unread **[S]** | The menu marks a thread unread. The thread shows a line where new content starts. | all | `web/hooks/useThreadActions.ts`; `web/components/chat/ThreadVisitWatermark.tsx` | none | — |
| TH-22 | Select many threads **[S]** | The person selects more than one thread and applies one action to all. | all | `web/threadSelectionStore.ts`; `web/components/Sidebar.tsx` | none | — |
| TH-23 | Thread status indicators | Each row shows working, needs approval, needs input, plan ready, limited, and pull request state. | all | `user/thread-sidebar.md`; `web/components/ThreadStatusIndicators.tsx` | Partial: Queue state and Run state badges (`rend/components/item-tab.tsx`) | — |
| TH-24 | Thread details card | A card shows pull requests, issues, usage, tasks, servers, and the context window. The person selects the rows. | all | `user/thread-sidebar.md`; `web/components/chat/ThreadDetailsCard.tsx` | Partial: Item tab metadata and Pull request section (`rend/components/item-tab.tsx`) | — |
| TH-25 | Right panel with tabs | A panel beside the thread has tabs: Browser, Terminal, Files, Diff, Pull request, Linked items, Device, Side chat. `mod+shift+t` opens the last closed tab again. | all | `user/thread-sidebar.md`; `web/components/RightPanelTabs.tsx` | Side panel with Tool surfaces and Subject surfaces (`rend/components/right-panel.tsx`) | — |
| TH-26 | Thread beside a thread | A subagent or a second thread opens as a tab in the right panel. | all | `user/thread-sidebar.md`; `web/components/chat/SideThreadPane.tsx` | Partial: more than one Item tab in the Side panel | — |
| TH-27 | Side chat | `/side` or `/btw` asks a question with the context of the thread. The main history does not change. | all | `user/thread-sidebar.md`; `web/components/chat/useSideChat.ts` | none | — |
| TH-28 | Fork from a response **[S]** | A button under a reply starts a new thread from that point. | Claude, Codex: native fork. Cursor SDK: context handoff | `web/components/chat/TimelineAssistantRows.tsx`; `user/portable-handoffs.md` | none | — |
| TH-29 | Thread navigation shortcuts | Next and previous thread, `mod+1` to `mod+9`, back and forward. | all | `user/keybindings.md`; `web/navigationHistory.ts` | Partial: back and forward (`rend/components/history-nav.tsx`) | — |
| TH-30 | Drop files on a thread row | Files dropped on a row open the thread and attach to its composer. | all | `user/thread-sidebar.md`; `web/sidebarPendingFileDropStore.ts` | none | — |
| TH-31 | Host pressure warning | The sidebar says when memory, disk, or CPU is low. On Linux the person can force stop an agent. | all | `user/background-service.md`; `web/components/sidebar/SidebarHostPressureWarning.tsx` | none. The renderer reports its own process health to the daemon (`rend/daemon/process-health.ts`); the person sees no warning **[I]** | — |
| TH-32 | Timeline minimap **[S]** | A small map of the conversation lets the person jump to a message. | all | `web/components/chat/TimelineMinimap.tsx` | none | — |

## Projects and Workspaces (12 features)

A t3code **project** is a folder on one machine. The Cogwork term is **Workspace**: a registered
repository.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| PJ-01 | Add a project | The person selects a folder, drops a folder on the sidebar, or runs `t3 app <path>`. | all | `user/install.md`; `web/components/CommandPaletteAddProject.tsx` | Register a Workspace (`rend/components/register-workspace-dialog.tsx`) | — |
| PJ-02 | New project | The app makes a Git repository with a README and a first commit. A private GitHub repository is optional. | all | `user/source-control.md`; `web/hooks/useNewProject.ts` | none | — |
| PJ-03 | Clone a project | The person selects a host or pastes a URL. The clone runs in the background while the person writes the first prompt. | all | `user/source-control.md`; `con/projectClone.ts` | none | — |
| PJ-04 | Publish repository | For a local repository with no remote, the app makes the remote and pushes. | all | `user/source-control.md`; `web/hooks/useNewProject.ts` | none | — |
| PJ-05 | Project with many repositories | One project covers more than one Git repository. The person adds folders or ignores a repository. | all | `user/multi-repo-projects.md`; `web/components/settings/ProjectRepositoriesSettings.tsx` | none. A Workspace is one registered repository **[I]** | — |
| PJ-06 | Pin and archive projects | Pinned projects sort first. Archived projects leave the pickers. | all | `user/project-settings.md`; `web/components/ProjectPinButton.tsx` | Partial: Deregister a Workspace (`packages/contracts/src/rpc.ts`) | — |
| PJ-07 | Project icon | The person sets an icon, an emoji, a monogram, or an image. | all | `user/project-settings.md`; `web/components/settings/ProjectIconPickerDialog.tsx` | none | — |
| PJ-08 | Project actions | Named shell commands (setup, dev, test). The person runs them from the thread, the palette, or a shortcut. An action can run when a worktree is made or when a thread settles, and can open a preview URL. | all | `user/t3-json.md`; `web/components/ProjectScriptsControl.tsx` | Partial: Worktree setup commands and linked paths. A person cannot run them (`eng/worktree-settings.ts`) | — |
| PJ-09 | Repository config file (`t3.json`) | A file in the repository gives actions, worktree defaults, and an icon to each person who opens it. | all | `user/t3-json.md`; `con/t3ProjectFile.ts` | none. "There is no repository settings file" (`apps/desktop/GLOSSARY-settings.md`) | — |
| PJ-10 | Settings scope and inheritance | A selector sets the machine and the project that the person edits. A layers icon shows where a value comes from. | all | `user/project-settings.md`; `web/components/settings/SettingInheritance.tsx` | Partial: Operation settings for one Workspace (`rend/components/workspace-operation-settings.tsx`) | — |
| PJ-11 | Provider on or off for one project | A project can disable a provider that the machine enables. | all | `user/project-settings.md`; `web/components/settings/ProviderSettingsPanel.tsx` | Partial: Harness on or off for the machine (`rend/routes/settings/providers.tsx`) | — |
| PJ-12 | Import projects and conversations | First run scans the folders of Claude Code, Codex, and Pi. It imports recent projects and up to 200 messages for each conversation. ACP agents have List sessions. | Claude, Codex, Pi; ACP agents | `user/welcome-page.md`; `web/components/onboarding/WelcomePage.tsx` | none | — |
