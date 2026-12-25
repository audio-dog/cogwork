# Tools of the thread list

This area holds the tools that help a person to find and to arrange threads. Four of them are in the
sidebar: the search field, the Project scope, the Worktree view, and the editor for what a thread row
shows. Two are in the open thread: the minimap of the timeline and the thread lineage. One shortcut
goes from the composer to the next thread. The Settings pages have the confirmations, the snooze
options and the instructions for titles. The agent has a Cogwork Tool for the same actions on a thread.

## Timeline minimap

The minimap is a small map of the turns at the left edge of the timeline. A person uses it to find a message in a long thread.

<!-- decisions:features TH-32 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-32** (feature, In, chat only, proof: scenario) Timeline minimap · Reason: Changed to In by the maintainer · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A small map of the conversation lets the person jump to a message.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/TimelineMinimap.tsx`
    - `.repos/t3code/apps/web/src/components/chat/timelineMinimapItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/timelineMinimapWheel.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
  - Acceptance lines
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): TH-32.1, TH-32.2, TH-32.3, TH-32.4, TH-32.5, TH-32.6, TH-32.7, TH-32.8, TH-32.9, TH-32.10, TH-32.11, TH-32.12, TH-32.13, TH-32.14, TH-32.15, TH-32.16, TH-32.17, TH-32.18, TH-32.19, TH-32.20, TH-32.21, TH-32.22
  - Rows that bear on it
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-138, LP-225, LP-D3, LP-D8
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): LP-D10
    - In [terminal-drawer-3.md](terminal-drawer-3.md): LP-D9
    - In [settings-appearance-4.md](settings-appearance-4.md): LP-171
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent organizes threads

The agent organizes the threads of the person with the Cogwork Tool `thread-update`.

<!-- decisions:features TH-34a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-34a** (feature, In, chat only, proof: scenario) The agent pins, snoozes, settles, archives, renames threads (T) · Reason: `t3_thread_organize` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/ThreadMetadataMcpService.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/delegatedTaskModes.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): TH-34a.1, TH-34a.2, TH-34a.3, TH-34a.4, TH-34a.5, TH-34a.6, TH-34a.7, TH-34a.8, TH-34a.9, TH-34a.10, TH-34a.11, TH-34a.12, TH-34a.13, TH-34a.14, TH-34a.15, TH-34a.19, TH-34a.20, TH-34a.21, TH-34a.22, TH-34a.23, TH-34a.24, TH-34a.25, TH-34a.26, TH-34a.27, TH-34a.28, TH-34a.29, TH-34a.30, TH-34a.31, TH-34a.32, TH-34a.33, TH-34a.34, TH-34a.16
    - In [threads-sidebar-tools-3.md](threads-sidebar-tools-3.md): TH-34a.17, TH-34a.18
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [mcp-project-skills-5.md](mcp-project-skills-5.md): AM-03
    - In [threads-sidebar-tools-3.md](threads-sidebar-tools-3.md): AS-401, AS-402, AS-419, AS-421, AS-422
    - In [issues-6.md](issues-6.md): TO-A8, TO-22, TO-23, TO-30
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47, MA-1004, AS-6104
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): WR-Q6, CM-40
    - In [search-activity-2.md](search-activity-2.md): SS-40
    - In [projects-settings-9.md](projects-settings-9.md): PO-03, CD-01, LP-90
    - In [threads-lifecycle-4.md](threads-lifecycle-4.md): LP-80
    - In [threads-panel-3.md](threads-panel-3.md): LP-61
    - In [requests-other-5.md](requests-other-5.md): LP-62
    - In [threads-lifecycle-14.md](threads-lifecycle-14.md): LP-64, LP-81
    - In [models-picker-permissions-7.md](models-picker-permissions-7.md): AS-420
    - In [composer-send-4.md](composer-send-4.md): PH-04
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): LP-276
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Send, then go to the next thread

A person who answers many threads sends a message and goes on to the next thread with one shortcut.

<!-- decisions:features TH-36 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-36** (feature, In, chat only, proof: scenario) Send, then go to the next thread (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: In an idle thread, `mod+Enter` sends and opens the next thread of the list. After the last thread, a new thread opens.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/advanceToNextThread.ts`
    - `.repos/t3code/apps/web/src/composer-logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/components/settings/KeybindingsSettings.logic.ts`
  - Acceptance lines
    - In [threads-sidebar-tools-3.md](threads-sidebar-tools-3.md): TH-36.12, TH-36.13, TH-36.14, TH-36.15, TH-36.1, TH-36.2, TH-36.3, TH-36.4, TH-36.5, TH-36.6, TH-36.7, TH-36.8, TH-36.9, TH-36.10, TH-36.11
  - Rows that bear on it
    - In [threads-sidebar-tools-3.md](threads-sidebar-tools-3.md): LP-16, KB-45
    - In [settings-frame-17.md](settings-frame-17.md): WR-Q11
    - In [composer-send-3.md](composer-send-3.md): SP-KB-217, SP-CH-3
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Search in the sidebar

The search field is the first control above the thread list. A person uses it to find a thread from the text that they remember.

<!-- decisions:features TH-38 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-38** (feature, In, chat only, proof: scenario) Search field in the sidebar, with recent searches (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A Search field above the thread list finds threads by title, branch, pull request, and message text. A history button lists recent searches and clears them.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadHeader.tsx`
    - `.repos/t3code/apps/web/src/searchQueryHistoryStore.ts`
    - `.repos/t3code/packages/client-runtime/src/searchQueryHistory.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadSearchMatch.tsx`
    - `.repos/t3code/apps/web/src/state/queries.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSearch.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadList.ts`
    - `.repos/t3code/packages/shared/src/paletteSearch.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadSearch.ts`
  - Acceptance lines
    - In [threads-sidebar-tools-3.md](threads-sidebar-tools-3.md): TH-38.19, TH-38.20, TH-38.21, TH-38.22, TH-38.23, TH-38.24, TH-38.25, TH-38.26, TH-38.27, TH-38.28, TH-38.29, TH-38.30, TH-38.31, TH-38.32, TH-38.33, TH-38.34
    - In [threads-sidebar-tools-4.md](threads-sidebar-tools-4.md): TH-38.35, TH-38.36, TH-38.37, TH-38.38, TH-38.39, TH-38.40, TH-38.41, TH-38.42, TH-38.43, TH-38.44, TH-38.45, TH-38.46, TH-38.47, TH-38.48, TH-38.49, TH-38.50, TH-38.51, TH-38.52, TH-38.53, TH-38.54, TH-38.55, TH-38.1, TH-38.2, TH-38.3, TH-38.4, TH-38.5, TH-38.6, TH-38.7, TH-38.8, TH-38.9, TH-38.10, TH-38.11, TH-38.12, TH-38.13, TH-38.14, TH-38.15, TH-38.16, TH-38.17, TH-38.18
  - Rows that bear on it
    - In [search-activity-5.md](search-activity-5.md): SS-34, WR-Q4, SS-30, LP-226
    - In [threads-sidebar-tools-4.md](threads-sidebar-tools-4.md): LP-13, LP-14
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): WR-2, WR-A9, LP-D2, LP-D4, LP-G2, WR-G2, LP-29
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [settings-appearance-4.md](settings-appearance-4.md): LP-171
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): LP-291
    - In [composer-send-2.md](composer-send-2.md): RD-1036
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Project scope of the sidebar

The Projects menu gives the thread list a Project scope.

<!-- decisions:features TH-39 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-39** (feature, In, chat only, proof: scenario) Project filter in the sidebar (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A Projects button filters the thread list to one project. `Shift`-click selects more. The thread menu has "Filter by <project>" and "Show all projects".
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarProjectScopeMenu.tsx`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadHeader.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/sidebarProjectGrouping.ts`
    - `.repos/t3code/apps/web/src/uiStateStore.ts`
    - `.repos/t3code/apps/web/src/components/ProjectComboboxRow.tsx`
    - `.repos/t3code/apps/web/src/components/ProjectPinButton.tsx`
    - `.repos/t3code/apps/web/src/hooks/useProjectGroupUpdate.ts`
    - `.repos/t3code/apps/web/src/components/ProjectMonogram.tsx`
    - `.repos/t3code/packages/shared/src/projectMonogram.ts`
  - Acceptance lines
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): TH-39.55, TH-39.51, TH-39.52, TH-39.53, TH-39.54, TH-39.56, TH-39.57, TH-39.58, TH-39.1, TH-39.2, TH-39.3, TH-39.4, TH-39.5, TH-39.6, TH-39.7, TH-39.8, TH-39.9, TH-39.10, TH-39.11, TH-39.12, TH-39.13, TH-39.14, TH-39.15, TH-39.16, TH-39.17, TH-39.18, TH-39.19, TH-39.20, TH-39.21, TH-39.22, TH-39.23, TH-39.24, TH-39.25, TH-39.26, TH-39.27, TH-39.28, TH-39.29, TH-39.30, TH-39.31, TH-39.32, TH-39.33, TH-39.34, TH-39.35, TH-39.36, TH-39.37, TH-39.38, TH-39.39, TH-39.40, TH-39.41, TH-39.42, TH-39.43, TH-39.44, TH-39.45
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): TH-39.46, TH-39.47, TH-39.48, TH-39.49, TH-39.50
  - Rows that bear on it
    - In [threads-sidebar-tools-4.md](threads-sidebar-tools-4.md): LP-13
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): LP-15
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): LP-18, LP-19, LP-21, LP-22, LP-23, LP-24, LP-27, LP-28, LP-44, LP-82, WR-36, WR-Q1, WE-66, WR-A10, WR-15, WR-37, WR-G12, LP-D6, LP-G5, RD-928, AS-108, AS-110
    - In [projects-add-2.md](projects-add-2.md): LP-20
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-29, WR-2, LP-D2, LP-D4
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): LP-108, LP-162
    - In [projects-add-10.md](projects-add-10.md): LP-25, LP-26, SP-PR-17, SP-PR-199
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): SP-PR-200
    - In [composer-commands-drafts-8.md](composer-commands-drafts-8.md): SP-FR-258
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): LP-36
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): LP-D5
    - In [projects-add-13.md](projects-add-13.md): LP-30, LP-G6, MA-619
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-panel-3.md](threads-panel-3.md): LP-D7
    - In [settings-appearance-4.md](settings-appearance-4.md): LP-171
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): WE-G3
    - In [projects-settings-10.md](projects-settings-10.md): SP-GE-18, SP-GE-38, AS-416
    - In [composer-send-2.md](composer-send-2.md): RD-1036
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [threads-sidebar-tools-16.md](threads-sidebar-tools-16.md)
- [threads-sidebar-tools-17.md](threads-sidebar-tools-17.md)
