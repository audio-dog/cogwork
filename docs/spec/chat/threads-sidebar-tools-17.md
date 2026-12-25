# Threads sidebar tools: the next sections of the area (part 17)

This file continues [threads-sidebar-tools.md](threads-sidebar-tools.md). It holds the next sections of
that file.

## Snooze options and title instructions

The feature has two settings of the Threads page: the options of each snooze menu, and the instructions for the titles of threads.

<!-- decisions:features TH-46 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-46** (feature, In, chat only, proof: scenario) Snooze choices and title instructions (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SnoozePresetsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SnoozePresetsSettings.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/ThreadTitleInstructionsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSettled.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.snooze.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadTitleRegenerationService.ts`
    - `.repos/t3code/packages/provider-core/src/server/textGenerationPrompts.ts`
  - Acceptance lines
    - In [threads-sidebar-tools-11.md](threads-sidebar-tools-11.md): TH-46.67, TH-46.68, TH-46.69, TH-46.70, TH-46.71, TH-46.72, TH-46.73, TH-46.74, TH-46.75, TH-46.77, TH-46.78, TH-46.82, TH-46.83, TH-46.84, TH-46.85, TH-46.88, TH-46.89, TH-46.90, TH-46.91
    - In [threads-sidebar-tools-12.md](threads-sidebar-tools-12.md): TH-46.92, TH-46.93, TH-46.100, TH-46.101, TH-46.102, TH-46.94, TH-46.95, TH-46.96, TH-46.97, TH-46.98, TH-46.99, TH-46.103, TH-46.104, TH-46.105, TH-46.106, TH-46.107, TH-46.108, TH-46.109, TH-46.110, TH-46.111, TH-46.112, TH-46.113, TH-46.123, TH-46.114, TH-46.115, TH-46.116, TH-46.117, TH-46.118, TH-46.119, TH-46.120, TH-46.121, TH-46.122, TH-46.1, TH-46.2, TH-46.3, TH-46.4, TH-46.5, TH-46.6, TH-46.7, TH-46.8, TH-46.9, TH-46.10, TH-46.11, TH-46.12, TH-46.13, TH-46.14, TH-46.15, TH-46.16, TH-46.17, TH-46.18, TH-46.19, TH-46.20, TH-46.21, TH-46.22, TH-46.23, TH-46.24, TH-46.25, TH-46.26, TH-46.27, TH-46.28, TH-46.29, TH-46.30, TH-46.31, TH-46.32, TH-46.33, TH-46.34
    - In [threads-sidebar-tools-13.md](threads-sidebar-tools-13.md): TH-46.35, TH-46.36, TH-46.37, TH-46.38, TH-46.39, TH-46.40, TH-46.41, TH-46.42, TH-46.43, TH-46.44, TH-46.45, TH-46.46, TH-46.47, TH-46.48, TH-46.49, TH-46.50, TH-46.51, TH-46.52, TH-46.53, TH-46.54, TH-46.55, TH-46.56, TH-46.57, TH-46.58, TH-46.59, TH-46.60, TH-46.61, TH-46.62, TH-46.63, TH-46.64, TH-46.65, TH-46.66
  - Rows that bear on it
    - In [threads-lifecycle-8.md](threads-lifecycle-8.md): LP-72, SP-TH-38, SP-TH-47, SP-TH-52, SP-TH-94, SP-TH-99, LP-78
    - In [threads-sidebar-tools-13.md](threads-sidebar-tools-13.md): SP-TH-125, SP-TH-126, SP-TH-127, SP-TH-37, SP-TH-39, SP-TH-40, SP-TH-41, SP-TH-42, SP-TH-43, SP-TH-44, SP-TH-45, SP-TH-46, SP-TH-49, SP-TH-51, SP-TH-54, SP-TH-55
    - In [threads-lifecycle-4.md](threads-lifecycle-4.md): SP-TH-73, SP-TH-74, SP-TH-75, AS-220
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): SP-TH-48, SP-TH-50, SP-TH-53, SP-TH-95, SP-Q209, AS-409, AS-410
    - In [threads-sidebar-tools-14.md](threads-sidebar-tools-14.md): SP-TH-56, SP-TH-57, SP-TH-133, SP-TH-97, SP-TH-96, SP-TH-134, AS-411, AS-406, SP-TH-131, SP-TH-135, AS-417, AS-424
    - In [projects-settings-4.md](projects-settings-4.md): SP-TH-123
    - In [threads-lifecycle-13.md](threads-lifecycle-13.md): SP-TH-100, SP-TH-98
    - In [threads-lifecycle-14.md](threads-lifecycle-14.md): SP-TH-137
    - In [settings-appearance-16.md](settings-appearance-16.md): AS-405
    - In [notifications-3.md](notifications-3.md): SP-GE-35
    - In [diffs-files-7.md](diffs-files-7.md): SP-Q15, SP-GE-45, SP-FR-146, SP-FR-251
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02, SP-FR-172, SP-FR-111
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-116, SP-FR-132, SP-FR-144, SP-FR-110, SP-FR-112, SP-FR-117
    - In [settings-frame-14.md](settings-frame-14.md): AS-407
    - In [projects-add-18.md](projects-add-18.md): SP-FR-268
    - In [settings-frame-8.md](settings-frame-8.md): SP-FR-223
    - In [settings-frame-9.md](settings-frame-9.md): AS-412, AS-209
    - In [projects-settings-13.md](projects-settings-13.md): SP-TH-136
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-TH-89
    - In [settings-appearance-18.md](settings-appearance-18.md): SP-TH-71
    - In [projects-add-21.md](projects-add-21.md): SP-TH-102
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-128
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134, SP-FR-108
    - In [settings-frame-6.md](settings-frame-6.md): SP-FR-90
    - In [search-activity-6.md](search-activity-6.md): LP-292
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): LO-44
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): MA-1144
    - In [harness-test-recordings-8.md](harness-test-recordings-8.md): MA-627
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SP-FR-60
    - In [projects-settings-10.md](projects-settings-10.md): SP-FR-208
    - In [settings-frame-7.md](settings-frame-7.md): SP-FR-118
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-TH-6
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): SP-TH-93, AS-210
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): RD-2117
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Worktree view

The Worktree view is one of the three views of the View menu. It is for a person who works on more than one branch at a time. t3code does not have it.

<!-- decisions:features TH-47 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-47** (feature, In, chat only, proof: scenario) Sidebar grouped by worktree (+) · Reason: t3code does not have it · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715608399) [3](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138)
  - Acceptance lines
    - In [threads-sidebar-tools-14.md](threads-sidebar-tools-14.md): TH-47.1, TH-47.2, TH-47.3, TH-47.4, TH-47.5, TH-47.6, TH-47.7, TH-47.8, TH-47.9, TH-47.10, TH-47.11, TH-47.12, TH-47.13, TH-47.14, TH-47.15, TH-47.16, TH-47.18, TH-47.22, TH-47.23, TH-47.24, TH-47.25, TH-47.26, TH-47.27, TH-47.29, TH-47.30, TH-47.31, TH-47.32, TH-47.33, TH-47.34, TH-47.35, TH-47.36, TH-47.37, TH-47.38, TH-47.39, TH-47.40
    - In [threads-sidebar-tools-15.md](threads-sidebar-tools-15.md): TH-47.41, TH-47.42, TH-47.43, TH-47.44, TH-47.45, TH-47.46, TH-47.47
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): LP-17, LP-46, LP-Q1, LP-165, LP-40, LP-41, LP-43, LP-50, LP-51, WR-Q5, WR-44, LP-107, MA-629, WR-48, AS-404, LP-109, AS-218
    - In [threads-panel-9.md](threads-panel-9.md): LP-39
    - In [threads-sidebar-tools-15.md](threads-sidebar-tools-15.md): LP-166, LP-Q2, WR-30, WR-32
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-03
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D2, WR-2, LP-D4, LP-29
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): WR-D8
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): LP-162
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): LP-D5
    - In [git-workspace-worktrees-5.md](git-workspace-worktrees-5.md): LP-42, AS-413
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): LP-D6
    - In [settings-appearance-4.md](settings-appearance-4.md): LP-171
    - In [projects-add-13.md](projects-add-13.md): LP-G6, MA-619
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-02, PM-21
    - In [requests-other-5.md](requests-other-5.md): LP-33
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): LP-34, AS-415
    - In [projects-settings-10.md](projects-settings-10.md): AS-418, SP-GE-18
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope TH-30, TH-31, TH-33, TH-34, TH-35, TH-41, TH-43, TH-45 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-30** (feature, Later, chat only, proof: none, the answer is Later) Drop files on a thread row · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Files dropped on a row open the thread and attach to its composer.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/sidebarPendingFileDropStore.ts`
- **TH-31** (feature, Later, chat only, proof: none, the answer is Later) Warning for low memory, disk or CPU; force stop · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The sidebar says when memory, disk, or CPU is low. On Linux the person can force stop an agent. Changed: The notice can now be hidden until the problem clears, for an hour, or until tomorrow. Evidence: D `user/background-service.md`. Changed: Text change only: "Low on memory". Changed: I did not confirm in source that force stop is for Linux only. The docs heading says Linux.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/background-service.md`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarHostPressureWarning.tsx`
  - Rows that bear on it
    - In [threads-sidebar-tools-15.md](threads-sidebar-tools-15.md): PO-32
- **TH-33** (feature, Later, chat only, proof: none, the answer is Later) Thread groups (N) · Reason: Labs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A group keeps related threads together in the sidebar, across projects and machines. Agents can read and change groups. A Labs switch for each machine, off by default. The person puts threads in a named group from the thread menu, by drag, or for many selected threads. The group heading collapses and has a menu: new thread in group, rename, ungroup, pin, settle, snooze, wake.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/packages/contracts/src/orchestrationV2.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadGroup.tsx`
  - Rows that bear on it
    - In [threads-lifecycle-4.md](threads-lifecycle-4.md): LP-89
- **TH-34** (feature, Later, chat only, proof: none, the answer is Later) Groups that an agent makes (N) (T) · Reason: Labs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: **Pop out into window** opens a thread in its own window. **Bring back here** returns it. A thread that an agent starts joins the group of its parent. A fork joins the group of its source. An agent adds or removes threads with `t3_thread_group`.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/threadPopoutStore.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/spawnGroup.ts`
- **TH-35** (feature, Later, chat only, proof: none, the answer is Later) Thread window that pops out (N) · Reason: Labs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Desktop only. A Labs switch, then "Pop out into window" in the thread menu. The window has the chat and the composer only. "Return to main window" brings it back.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/threadPopoutStore.ts`
    - `.repos/t3code/apps/desktop/src/ipc/methods/window.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
- **TH-41** (feature, Later, chat only, proof: none, the answer is Later) Setting that hides the sidebar links (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A setting hides the Pull requests, Issues, and Usage links of the sidebar.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SidebarNavigationSettings.tsx`
  - Rows that bear on it
    - In [threads-sidebar-tools-15.md](threads-sidebar-tools-15.md): LP-10, LP-164
- **TH-43** (feature, Later, chat only, proof: none, the answer is Later) Merge a fork back into its parent (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: In a fork, "Merge back to <parent>" puts the conversation of the fork into the source thread. An agent does it with `t3_thread_transfer`. Changed: I did not confirm which agents can receive a merge back.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/contracts/src/orchestrationV2.ts`
  - Rows that bear on it
    - In [git-branches-commit-8.md](git-branches-commit-8.md): MA-601
    - In [process-rules-3.md](process-rules-3.md): MA-1304
- **TH-45** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Settle and snooze with no connection (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The action waits locally ("Pending", "Waiting to sync") and syncs on reconnect.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/connection/threadTriageOutboxStore.ts`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
