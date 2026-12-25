# The life of a thread

This area holds what a person does with a thread after it exists: pin, order, rename, group, settle,
snooze, archive, delete and mark as unread. It also holds what Cogwork does with a thread when no person
acts: the Working section and the automatic settlement. Most of these acts start in the thread list of the
sidebar, on a row or in its menu. Two pages of Settings belong to the area in part: Threads and Archive.
The look of a row and its status, the sections of the list, and the search are in the other files of the
thread areas.

## Pin and reorder

A person uses the pin and the drag to arrange the thread list.

<!-- decisions:features TH-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-10** (feature, In, chat only, proof: scenario) Pin and reorder threads · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person pins a thread and drags threads between groups. The order syncs. Changed: Manual order in Active now works while the Working section is on. A thread that returns from Working goes to the top. Threads in a group stay with their group.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/Sidebar.drag.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.pointer.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarListMarkers.tsx`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSort.ts`
    - `.repos/t3code/packages/shared/src/pinOrderKey.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
  - Acceptance lines
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): TH-10.1, TH-10.2, TH-10.3, TH-10.4, TH-10.5, TH-10.6, TH-10.7, TH-10.8, TH-10.9, TH-10.10, TH-10.11, TH-10.12, TH-10.13, TH-10.14, TH-10.15, TH-10.22, TH-10.23, TH-10.24, TH-10.25, TH-10.26, TH-10.27, TH-10.28, TH-10.29, TH-10.16, TH-10.17, TH-10.18, TH-10.19, TH-10.20, TH-10.21
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40, CM-21, LP-32, LP-48, LP-73, LP-76, LP-88, WR-Q6, RD-1101, SP-GE-21, LP-D5, KB-29, MA-618, MA-433, LP-31
    - In [search-activity-2.md](search-activity-2.md): SS-40
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47
    - In [requests-other-5.md](requests-other-5.md): LP-33
    - In [terminal-actions-3.md](terminal-actions-3.md): WR-Q12
    - In [notifications-3.md](notifications-3.md): SP-GE-35
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [threads-lifecycle-3.md](threads-lifecycle-3.md): AS-223, RD-1102
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Undo

The notice in the footer of the sidebar is the way back from an action on a thread.

<!-- decisions:features TH-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-11** (feature, In, chat only, proof: scenario) Undo for 5 seconds after a sidebar action · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A 5-second Undo toast follows unpin, settle, snooze, archive, and discard draft.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadUndoNotice.tsx`
    - `.repos/t3code/apps/web/src/hooks/showThreadUndoNotice.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadUndo.ts`
    - `.repos/t3code/apps/web/src/components/AppSidebarLayout.tsx`
    - `.repos/t3code/apps/web/src/lib/discardComposerDraft.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarDraftBlock.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
  - Acceptance lines
    - In [threads-lifecycle-3.md](threads-lifecycle-3.md): TH-11.1, TH-11.2, TH-11.3, TH-11.4, TH-11.5, TH-11.6, TH-11.7, TH-11.8, TH-11.9, TH-11.10, TH-11.11, TH-11.12, TH-11.13, TH-11.14, TH-11.15, TH-11.16, TH-11.17, TH-11.18, TH-11.19, TH-11.20, TH-11.23, TH-11.24, TH-11.25, TH-11.26, TH-11.27, TH-11.28, TH-11.21, TH-11.22
  - Rows that bear on it
    - In [threads-lifecycle-3.md](threads-lifecycle-3.md): LP-91, LP-92, LP-93, LP-94, LP-95, KB-36
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47
    - In [settings-frame-9.md](settings-frame-9.md): WR-70
    - In [projects-settings-9.md](projects-settings-9.md): SS-A5
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): WR-Q6
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [composer-commands-drafts-8.md](composer-commands-drafts-8.md): AS-219, AS-4205
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The title of a thread

A title is how a person finds a thread. A person writes it, or a model writes it. The settings of the text generation on the page Threads are here, because they are the settings of the title.

<!-- decisions:features TH-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-12** (feature, In, chat only, proof: scenario) Rename a thread; make a new title with a model · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `F2` renames. The menu makes a new title with the text generation model.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatHeader.tsx`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/components/threadTitleRegenerationToast.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadTitleRegeneration.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadTitleRegenerationService.ts`
    - `.repos/t3code/apps/server/src/textGeneration/TextGeneration.ts`
    - `.repos/t3code/apps/web/src/components/settings/ThreadTitleInstructionsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/packages/provider-core/src/server/textGenerationPrompts.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [threads-lifecycle-3.md](threads-lifecycle-3.md): TH-12.1, TH-12.2, TH-12.3, TH-12.4, TH-12.49, TH-12.50, TH-12.51, TH-12.52, TH-12.53, TH-12.54, TH-12.55, TH-12.56, TH-12.57, TH-12.58, TH-12.59, TH-12.60, TH-12.61, TH-12.62, TH-12.63, TH-12.64, TH-12.65, TH-12.66, TH-12.67
    - In [threads-lifecycle-4.md](threads-lifecycle-4.md): TH-12.68, TH-12.69, TH-12.70, TH-12.71, TH-12.72, TH-12.5, TH-12.6, TH-12.7, TH-12.8, TH-12.9, TH-12.10, TH-12.11, TH-12.12, TH-12.13, TH-12.14, TH-12.15, TH-12.16, TH-12.17, TH-12.18, TH-12.19, TH-12.20, TH-12.21, TH-12.22, TH-12.23, TH-12.24, TH-12.25, TH-12.26, TH-12.27, TH-12.28, TH-12.29, TH-12.31, TH-12.32, TH-12.33, TH-12.34, TH-12.35, TH-12.36, TH-12.37, TH-12.38, TH-12.39, TH-12.40, TH-12.41, TH-12.42, TH-12.43, TH-12.44, TH-12.45, TH-12.46, TH-12.47, TH-12.48
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-21, LP-88, MA-618, MA-433
    - In [search-activity-2.md](search-activity-2.md): SS-40
    - In [threads-lifecycle-4.md](threads-lifecycle-4.md): LP-57, LP-79, LP-80, SP-TH-73, SP-TH-74, SP-TH-75, AS-220, LP-89, KB-31, LO-43
    - In [search-activity-6.md](search-activity-6.md): LP-292
    - In [models-picker-permissions-8.md](models-picker-permissions-8.md): SP-KB-111, SP-MP-29, SP-MP-27
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-TH-68, SP-TH-89, SP-TH-114, SP-TH-118, SP-TH-121, SP-TH-69, SP-TH-67
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-TH-110, LO-42, SP-TH-6
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-111, SP-TH-91, SP-TH-92, SP-TH-129, SP-TH-128, SP-TH-2, SP-MP-6
    - In [models-list-meter-9.md](models-list-meter-9.md): AS-211, AS-212, MA-718, MA-733, MA-760, SP-MP-64, LO-30, RD-2114
    - In [models-picker-permissions-12.md](models-picker-permissions-12.md): SP-TH-130, SP-TH-101, SP-TH-119, SP-MP-28, SP-MP-25
    - In [projects-settings-12.md](projects-settings-12.md): AS-213, AS-227
    - In [settings-appearance-18.md](settings-appearance-18.md): SP-TH-70, SP-TH-72, SP-TH-71
    - In [projects-settings-13.md](projects-settings-13.md): SP-TH-136
    - In [projects-add-21.md](projects-add-21.md): SP-TH-102
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): SP-TH-93, AS-210
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47
    - In [models-picker-permissions-3.md](models-picker-permissions-3.md): SP-TH-124
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [composer-send-2.md](composer-send-2.md): LP-169
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-4, LO-44
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [models-picker-permissions-9.md](models-picker-permissions-9.md): LO-55
    - In [settings-frame-6.md](settings-frame-6.md): SP-FR-120
    - In [settings-appearance-14.md](settings-appearance-14.md): SP-FR-62
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): RD-2117
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Working section

The section keeps the threads that need nothing from the person apart from the threads that do.

<!-- decisions:features TH-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-13** (feature, In, chat only, proof: scenario) Working section · Reason: Not beta in t3code now · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Threads that run or wait on background work move to a Working group. Changed: The Working section is not beta now. It is on by default, at Settings → General. Evidence: D `user/thread-sidebar.md`. Changed: Manual order in Active now works while the Working section is on. A thread that returns from Working goes to the top. Threads in a group stay with their group.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarListMarkers.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadInbox.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadList.ts`
  - Acceptance lines
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): TH-13.14, TH-13.15, TH-13.16, TH-13.17, TH-13.18, TH-13.19, TH-13.21, TH-13.22, TH-13.23, TH-13.24, TH-13.1, TH-13.2, TH-13.3, TH-13.4, TH-13.5, TH-13.6, TH-13.7, TH-13.8, TH-13.9, TH-13.10, TH-13.11, TH-13.12, TH-13.13
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40, LP-D5
    - In [requests-other-5.md](requests-other-5.md): LP-33
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): LP-34, LP-37, SP-GE-19, LP-35, SP-GE-48, CM-23, LP-38, AS-415, MA-532, LP-36, LP-106
    - In [notifications-3.md](notifications-3.md): HI-04, SP-GE-35, HI-61
    - In [terminal-actions-3.md](terminal-actions-3.md): WR-31
    - In [subagents-5.md](subagents-5.md): HI-11
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004, AS-6104
    - In [pull-requests-link-8.md](pull-requests-link-8.md): AS-4909
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Project view

The View menu gives the thread list a different form. The Worktree view is in the spec of the tools of the sidebar.

<!-- decisions:features TH-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-14** (feature, In, chat only, proof: scenario) Group threads in folders for each Project · Reason: A choice of the person, not a Labs setting (#1535 LP-165). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Active threads show in project folders that collapse. Changed: The switch is now on mobile also (
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/sidebarProjectGrouping.ts`
    - `.repos/t3code/apps/web/src/components/settings/LabsSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarProjectFolderHeader.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadListV2.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/uiStateStore.ts`
  - Acceptance lines
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): TH-14.22, TH-14.23, TH-14.24, TH-14.25, TH-14.26, TH-14.27, TH-14.28, TH-14.29, TH-14.1, TH-14.2, TH-14.3, TH-14.4, TH-14.5, TH-14.6, TH-14.7, TH-14.8, TH-14.9, TH-14.10, TH-14.11, TH-14.12, TH-14.13, TH-14.14, TH-14.16, TH-14.17, TH-14.18, TH-14.19
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): TH-14.20, TH-14.21
  - Rows that bear on it
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): LP-17, LP-40, LP-41, LP-43, LP-46, LP-50, LP-51, LP-165, LP-Q1, WR-48, WR-Q17, WR-44, LP-109, AS-218, WR-Q5, AS-404, LP-107, MA-629, LP-15
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): LP-38
    - In [git-workspace-worktrees-5.md](git-workspace-worktrees-5.md): LP-42
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): LP-D5
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [projects-settings-10.md](projects-settings-10.md): LO-15
    - In [approvals-questions-11.md](approvals-questions-11.md): AS-6104
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [threads-lifecycle-15.md](threads-lifecycle-15.md)
- [threads-lifecycle-16.md](threads-lifecycle-16.md)
