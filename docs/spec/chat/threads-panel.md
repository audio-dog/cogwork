# Threads: the status, the details card, the right panel, and the threads beside a thread

This area is about what a person sees around a thread. The row of a thread in the sidebar shows its
status. The details card and the right panel show the facts, the files and the other threads that go
with the open thread. A person starts a side chat or a fork from a thread, and moves between threads
with the keyboard.

The sections of the sidebar, the actions on a row and the Lineage section are in other files of this
folder. The content of each part of the details card and of each tab of the right panel is with the
feature that owns it: this file has the card and the panel that hold them.

## Status on the thread row

A person sees in the sidebar which thread works, which thread waits for them, and which thread has
something new. The card at the right of a row gives more facts about the thread.

<!-- decisions:features TH-23 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-23** (feature, In, chat only, proof: scenario) Status on the thread row · Reason: Also "needs the person" for background work · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Each row shows working, needs approval, needs input, plan ready, limited, and pull request state. Changed: An agent can mark a wait as one that needs the person, for example a sign-in link. The thread then asks for input and does not show Working.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarProjectFolderHeader.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadHoverCard.tsx`
    - `.repos/t3code/apps/web/src/components/ui/shared-tooltip.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadStatusIndicators.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadStatus.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadListV2.ts`
    - `.repos/t3code/packages/client-runtime/src/state/models.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadShell.ts`
    - `.repos/t3code/packages/shared/src/orchestrationV2PendingBackgroundWork.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
  - Acceptance lines
    - In [threads-panel-2.md](threads-panel-2.md): TH-23.1, TH-23.2, TH-23.3, TH-23.4, TH-23.5, TH-23.6, TH-23.8, TH-23.9, TH-23.10, TH-23.11, TH-23.12, TH-23.13, TH-23.14, TH-23.15, TH-23.16, TH-23.17, TH-23.18, TH-23.19, TH-23.20, TH-23.21, TH-23.22, TH-23.23, TH-23.24, TH-23.25, TH-23.26, TH-23.27, TH-23.28, TH-23.29, TH-23.34, TH-23.35, TH-23.36, TH-23.37, TH-23.38, TH-23.77, TH-23.78, TH-23.39, TH-23.40, TH-23.41, TH-23.42, TH-23.43, TH-23.44, TH-23.45, TH-23.46, TH-23.47, TH-23.48, TH-23.49, TH-23.51, TH-23.52, TH-23.53, TH-23.54, TH-23.55, TH-23.56, TH-23.57, TH-23.58, TH-23.59, TH-23.60, TH-23.61, TH-23.62, TH-23.63, TH-23.64
    - In [threads-panel-3.md](threads-panel-3.md): TH-23.65, TH-23.66, TH-23.67, TH-23.68, TH-23.69, TH-23.70, TH-23.71, TH-23.72, TH-23.73, TH-23.74, TH-23.75, TH-23.76
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): HI-04, SL-24, HI-61, HI-62
    - In [approvals-questions-9.md](approvals-questions-9.md): AM-10
    - In [search-activity-3.md](search-activity-3.md): SS-56
    - In [threads-panel-3.md](threads-panel-3.md): LP-11, LP-49, LP-54, LP-59, LP-61, LP-66, LP-96, LP-97, LP-65, LP-58, LP-99, LP-163, LP-167, LP-170, LP-D7, LP-G4, LP-G8, WR-45, WR-51, WR-52, WR-55, WR-56, WR-G1, WR-G5
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): LP-41, LP-50, LP-51, WR-44, WR-48, WR-Q17, MA-629
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): LP-48, CM-40
    - In [threads-lifecycle-14.md](threads-lifecycle-14.md): LP-53, LP-64, LP-67
    - In [subagents-6.md](subagents-6.md): LP-60
    - In [requests-other-5.md](requests-other-5.md): LP-62
    - In [requests-other-4.md](requests-other-4.md): LP-63
    - In [share-handoff-4.md](share-handoff-4.md): LP-98
    - In [plan-mode-3.md](plan-mode-3.md): WR-46, WR-Q2, AS-308, MA-323
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): LP-52
    - In [threads-lifecycle-8.md](threads-lifecycle-8.md): LP-100
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): LP-101, LP-102, AS-217
    - In [diffs-rewind-toolbar-5.md](diffs-rewind-toolbar-5.md): WR-50
    - In [secrets-2.md](secrets-2.md): WR-53
    - In [threads-panel-4.md](threads-panel-4.md): WR-Q14, WR-Q18, CM-03, CM-13, CM-15, CM-A5, AS-301, AS-104, WR-65, WR-54, WR-A3, MA-324, AS-311, HT-1008, AS-312, RD-828, AS-7023
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): CM-23, MA-532
    - In [subagents-5.md](subagents-5.md): HI-11
    - In [plan-mode-2.md](plan-mode-2.md): HI-52
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-05
    - In [approvals-questions-6.md](approvals-questions-6.md): PO-31, MA-622
    - In [requests-other-3.md](requests-other-3.md): SL-21
    - In [approvals-questions-3.md](approvals-questions-3.md): SP-12
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): SP-AP-82
    - In [terminal-actions-3.md](terminal-actions-3.md): AS-403, WR-Q12
    - In [settings-appearance-4.md](settings-appearance-4.md): MA-605, MA-606, MA-607, MA-608, MA-612
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): MA-610
    - In [projects-add-13.md](projects-add-13.md): MA-619
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004, AS-6104
    - In [notifications-4.md](notifications-4.md): MA-325, HA-28
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Thread details card

The card gives the facts of the open thread in one place, and the person selects its parts.

<!-- decisions:features TH-24 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-24** (feature, In, chat only, proof: scenario) Thread details card · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A card shows pull requests, issues, usage, tasks, servers, and the context window. The person selects the rows. Changed: The card also has Repositories, Automations, Lineage, Side chats, and Machine load (off by default).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsCard.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsBlocks.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsSection.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRepositorySections.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsItemsMenu.tsx`
    - `.repos/t3code/apps/web/src/components/chat/threadDetailsItems.ts`
    - `.repos/t3code/apps/web/src/components/chat/threadDetailsCardLayout.ts`
    - `.repos/t3code/apps/web/src/components/chat/PanelLayoutControls.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useRightPanelActions.ts`
    - `.repos/t3code/apps/web/src/rightPanelStore.ts`
    - `.repos/t3code/apps/web/src/threadDetailsExpandedStore.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsIssueRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsUsage.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsTasks.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsControl.tsx`
  - Acceptance lines
    - In [threads-panel-4.md](threads-panel-4.md): TH-24.29, TH-24.30, TH-24.31, TH-24.32, TH-24.33, TH-24.1, TH-24.2, TH-24.3, TH-24.4, TH-24.5, TH-24.6
    - In [threads-panel-5.md](threads-panel-5.md): TH-24.7, TH-24.8, TH-24.9, TH-24.10, TH-24.11, TH-24.12, TH-24.13, TH-24.14, TH-24.15, TH-24.16, TH-24.17, TH-24.18, TH-24.19, TH-24.20, TH-24.24, TH-24.25, TH-24.26, TH-24.27, TH-24.28
  - Rows that bear on it
    - In [terminal-actions-2.md](terminal-actions-2.md): LP-129
    - In [threads-panel-5.md](threads-panel-5.md): LP-139, AS-303, KB-76
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [settings-appearance-15.md](settings-appearance-15.md): SP-AP-34, SP-AP-35, SP-AP-36, SP-AP-51
    - In [settings-appearance-16.md](settings-appearance-16.md): SP-AP-37, SP-AP-43, SP-AP-44, SP-AP-45, SP-AP-46, SP-AP-47, SP-AP-49, SP-AP-171, SP-AP-190, SP-Q104
    - In [git-branches-commit-10.md](git-branches-commit-10.md): SP-AP-38
    - In [projects-add-18.md](projects-add-18.md): SP-AP-39, AS-3709
    - In [git-guards-3.md](git-guards-3.md): SP-AP-40
    - In [git-guards-2.md](git-guards-2.md): SP-AP-41
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): SP-AP-42, CM-42
    - In [plan-mode-3.md](plan-mode-3.md): SP-AP-48
    - In [models-list-meter-5.md](models-list-meter-5.md): SP-AP-50
    - In [terminal-drawer-3.md](terminal-drawer-3.md): WR-60
    - In [settings-appearance-3.md](settings-appearance-3.md): SP-Q106
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SET-02
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Right panel with tabs

The panel holds the things that a person reads beside the conversation.

<!-- decisions:features TH-25 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-25** (feature, In, chat only, proof: scenario) Right panel with tabs · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A panel beside the thread has tabs: Browser, Terminal, Files, Diff, Pull request, Linked items, Device, Side chat. `mod+shift+t` opens the last closed tab again. Changed: New tab kind Subagents. New tab action "Keep open" for a file preview tab.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/RightPanelTabs.tsx`
    - `.repos/t3code/apps/web/src/components/RightPanelSheet.tsx`
    - `.repos/t3code/apps/web/src/hooks/useRightPanelSheetLayout.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatRightPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/RightPanelSurfaceContent.tsx`
    - `.repos/t3code/apps/web/src/components/chat/PanelLayoutControls.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useRightPanelActions.ts`
    - `.repos/t3code/apps/web/src/components/preview/PreviewPanelShell.tsx`
    - `.repos/t3code/apps/web/src/hooks/usePreviewPanelInlineSize.ts`
    - `.repos/t3code/apps/web/src/hooks/useRightPanelSurfaceClose.ts`
    - `.repos/t3code/apps/web/src/hooks/useProactivePanels.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
    - `.repos/t3code/apps/web/src/rightPanelStore.ts`
    - `.repos/t3code/apps/web/src/closedViewStore.ts`
    - `.repos/t3code/apps/web/src/reopenClosedView.ts`
    - `.repos/t3code/apps/web/src/components/ReopenClosedViewShortcut.tsx`
    - `.repos/t3code/apps/web/src/hooks/useResizableWidth.ts`
    - `.repos/t3code/apps/web/src/rightPanelLayout.ts`
  - Acceptance lines
    - In [threads-panel-5.md](threads-panel-5.md): TH-25.42, TH-25.43, TH-25.44, TH-25.45, TH-25.46, TH-25.47, TH-25.48, TH-25.49, TH-25.50, TH-25.1, TH-25.2, TH-25.3, TH-25.4, TH-25.5, TH-25.6, TH-25.7, TH-25.8, TH-25.9, TH-25.10, TH-25.11, TH-25.12, TH-25.13, TH-25.14, TH-25.15, TH-25.16, TH-25.17, TH-25.18, TH-25.19, TH-25.20, TH-25.21, TH-25.22, TH-25.23, TH-25.24, TH-25.25, TH-25.26, TH-25.27
    - In [threads-panel-6.md](threads-panel-6.md): TH-25.28, TH-25.29, TH-25.30, TH-25.31, TH-25.32, TH-25.33, TH-25.34, TH-25.35, TH-25.36, TH-25.37, TH-25.38, TH-25.39, TH-25.40, TH-25.41
  - Rows that bear on it
    - In [threads-panel-6.md](threads-panel-6.md): LP-1, LP-147, RD-601, RD-612, RD-613, RD-616, RD-706, RD-707, RD-708, RD-716, RD-717, RD-931, RD-932, KB-7, KB-8, KB-9, KB-10, RD-602, RD-603, RD-604, RD-636, RD-637
    - In [terminal-actions-2.md](terminal-actions-2.md): LP-129
    - In [diffs-files-10.md](diffs-files-10.md): LP-148, LP-149, AS-306
    - In [diffs-files-3.md](diffs-files-3.md): WR-67, AS-304, GC-41, MA-616
    - In [terminal-drawer-3.md](terminal-drawer-3.md): LP-D9, WR-60
    - In [diffs-files-6.md](diffs-files-6.md): SP-DI-10, SP-DI-11, SP-DI-15
    - In [diffs-files-9.md](diffs-files-9.md): RD-634, KB-85
    - In [terminal-drawer-4.md](terminal-drawer-4.md): RD-718
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): RD-1101
    - In [threads-lifecycle-3.md](threads-lifecycle-3.md): RD-1102
    - In [diffs-files-7.md](diffs-files-7.md): AS-307
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622
    - In [process-rules-4.md](process-rules-4.md): MA-1101
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [settings-frame-6.md](settings-frame-6.md): SP-FR-8
    - In [settings-frame-8.md](settings-frame-8.md): SP-D14, SP-FR-240
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [terminal-actions-3.md](terminal-actions-3.md): AS-5401
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A second thread as a tab beside the thread

A person reads a Subagent, a side chat or a different thread, and keeps the open thread in view.

<!-- decisions:features TH-26 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-26** (feature, In, chat only, proof: scenario) A second thread as a tab beside the thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A subagent or a second thread opens as a tab in the right panel.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/chat/SideThreadPane.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipIcon.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRelationshipsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/RightPanelSurfaceContent.tsx`
    - `.repos/t3code/apps/web/src/components/RightPanelTabs.tsx`
    - `.repos/t3code/apps/web/src/lib/sideChatPane.ts`
    - `.repos/t3code/apps/web/src/hooks/useOpenSurfaceInMainView.ts`
    - `.repos/t3code/apps/web/src/rightPanelStore.ts`
    - `.repos/t3code/packages/client-runtime/src/sideThread.ts`
  - Acceptance lines
    - In [threads-panel-6.md](threads-panel-6.md): TH-26.30, TH-26.1, TH-26.2, TH-26.3, TH-26.4, TH-26.5, TH-26.6, TH-26.7, TH-26.8, TH-26.9, TH-26.10, TH-26.11
    - In [threads-panel-7.md](threads-panel-7.md): TH-26.12, TH-26.13, TH-26.14, TH-26.15, TH-26.16, TH-26.17, TH-26.18, TH-26.19, TH-26.20, TH-26.21, TH-26.22, TH-26.23, TH-26.24, TH-26.25, TH-26.26, TH-26.27, TH-26.28, TH-26.29
  - Rows that bear on it
    - In [diffs-files-10.md](diffs-files-10.md): LP-149
    - In [plan-mode-4.md](plan-mode-4.md): CM-30
    - In [settings-appearance-17.md](settings-appearance-17.md): SP-CH-10, SP-CH-11, SP-CH-18
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-CH-14
    - In [threads-panel-7.md](threads-panel-7.md): AS-305
    - In [diffs-files-3.md](diffs-files-3.md): MA-616, AS-304
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): LP-294
    - In [composer-send-4.md](composer-send-4.md): SP-CH-22
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [threads-panel-11.md](threads-panel-11.md)
