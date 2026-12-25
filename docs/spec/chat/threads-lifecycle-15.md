# Threads lifecycle: the next sections of the area (part 15)

This file continues [threads-lifecycle.md](threads-lifecycle.md). It holds the next sections of that
file.

## Settle

A settle is the sign of the person that a thread is done for now. The parts of a thread row that the pointer or the focus shows are here, because the button "Settle" is one of them. The motion of the list is here also.

<!-- decisions:features TH-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-15** (feature, In, chat only, proof: scenario) Settle and un-settle · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: "Done for now". The thread moves to Settled. A new message makes it active again. Changed: Settle of the open thread opens the next thread. Not in the row; in the old commit also.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/settleAndAdvance.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.motion.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadStatusLine.tsx`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadList.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/PendingSettleScripts.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
  - Acceptance lines
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): TH-15.34, TH-15.35, TH-15.36, TH-15.37, TH-15.38, TH-15.40, TH-15.2, TH-15.3, TH-15.4, TH-15.5, TH-15.6, TH-15.7, TH-15.8, TH-15.9, TH-15.10, TH-15.11, TH-15.12, TH-15.13, TH-15.14, TH-15.15, TH-15.16, TH-15.17, TH-15.18, TH-15.19, TH-15.20, TH-15.21, TH-15.22, TH-15.23, TH-15.24, TH-15.25, TH-15.26, TH-15.27
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): TH-15.28, TH-15.29, TH-15.30, TH-15.31, TH-15.32, TH-15.33, TH-15.39
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40, LP-D5, LP-88, WR-Q6, MA-618, MA-433
    - In [projects-settings-9.md](projects-settings-9.md): PO-03
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): PO-43, LP-52, LP-68, LP-69, LP-70, LP-71, LP-77, LP-276, LP-74, LP-103, LP-162, LP-168, AS-214, LP-104, LP-108, LP-105, LP-110, LP-113, LP-111, LP-112, PO-A4, KB-32, AS-225
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-07
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): LP-34, LP-35, LP-36, LP-106
    - In [subagents-6.md](subagents-6.md): PO-02
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): LP-107, WR-48, WR-Q17
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47, MA-1004, AS-6104
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): SP-PR-208
    - In [projects-add-17.md](projects-add-17.md): SP-PR-107, SP-PR-108
    - In [pull-requests-agent-cards-4.md](pull-requests-agent-cards-4.md): GC-73
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [terminal-actions-3.md](terminal-actions-3.md): SP-TH-88
    - In [search-activity-2.md](search-activity-2.md): SS-40
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Snooze

A snooze puts a thread away until a time. The dialog for a custom time has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features TH-16 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-16** (feature, In, chat only, proof: scenario) Snooze, with early wake · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person hides a thread until a time. Presets, a custom time, and Wake are available. It wakes early on an approval, a question, or an error.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/CustomSnoozeDialog.tsx`
    - `.repos/t3code/apps/web/src/components/customSnoozeDialogStore.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.snooze.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSettled.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/UsageLimitRecoveryWorker.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
  - Acceptance lines
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): TH-16.53, TH-16.54, TH-16.55, TH-16.56, TH-16.57, TH-16.58, TH-16.59, TH-16.60, TH-16.1, TH-16.2, TH-16.3, TH-16.4, TH-16.5, TH-16.6, TH-16.7, TH-16.8, TH-16.9, TH-16.10, TH-16.11, TH-16.12, TH-16.13
    - In [threads-lifecycle-8.md](threads-lifecycle-8.md): TH-16.14, TH-16.15, TH-16.16, TH-16.17, TH-16.18, TH-16.19, TH-16.20, TH-16.21, TH-16.22, TH-16.23, TH-16.24, TH-16.25, TH-16.26, TH-16.27, TH-16.28, TH-16.29, TH-16.30, TH-16.31, TH-16.32, TH-16.33, TH-16.34, TH-16.35, TH-16.36, TH-16.37, TH-16.38, TH-16.39, TH-16.40, TH-16.41, TH-16.42, TH-16.43, TH-16.44, TH-16.45, TH-16.46, TH-16.47, TH-16.48, TH-16.49, TH-16.50, TH-16.51, TH-16.52
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40, LP-D5, LP-88, WR-Q6, MA-618, MA-433
    - In [projects-settings-9.md](projects-settings-9.md): PO-03
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): PO-43, LP-52, LP-68, LP-69, LP-70, LP-71, LP-276, LP-74, LP-103, LP-168, PO-A4
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): LP-34, LP-35, LP-36
    - In [threads-lifecycle-8.md](threads-lifecycle-8.md): LP-72, LP-78, SP-TH-32, SP-TH-38, SP-TH-47, SP-TH-94, SP-TH-52, SP-TH-99, LP-100
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): LP-102, SP-TH-48, SP-TH-50, SP-TH-53, SP-Q209, SP-TH-95, SP-TH-33, SP-TH-86, HA-A2, LP-101, AS-217, AS-409, AS-410
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47, MA-1004
    - In [projects-settings-12.md](projects-settings-12.md): SP-TH-25, SP-Q203, SP-TH-107
    - In [projects-settings-13.md](projects-settings-13.md): SP-TH-3
    - In [settings-frame-14.md](settings-frame-14.md): AS-407
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): MA-629
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): LO-44
    - In [search-activity-2.md](search-activity-2.md): SS-40
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): AS-210
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Archive

An archive puts a thread away with no time. The page Archive of Settings is the list of these threads.

<!-- decisions:features TH-17 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-17** (feature, In, chat only, proof: scenario) Archive, with an Archive list · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The thread leaves the sidebar and search. Settings has an Archive list.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/settings/ArchivedThreadsPanel.tsx`
    - `.repos/t3code/apps/web/src/lib/archivedThreadsState.ts`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
  - Acceptance lines
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): TH-17.35, TH-17.36, TH-17.37, TH-17.38, TH-17.39, TH-17.40, TH-17.41, TH-17.42, TH-17.1, TH-17.2, TH-17.3, TH-17.4, TH-17.5, TH-17.6, TH-17.7, TH-17.8, TH-17.9, TH-17.10, TH-17.11, TH-17.12, TH-17.13, TH-17.14, TH-17.15, TH-17.16, TH-17.17, TH-17.18, TH-17.19, TH-17.20, TH-17.21, TH-17.22, TH-17.23, TH-17.24, TH-17.25, TH-17.26, TH-17.27, TH-17.28, TH-17.29, TH-17.30, TH-17.31, TH-17.32, TH-17.33, TH-17.34
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40, LP-88, WR-Q6, MA-618
    - In [search-activity-2.md](search-activity-2.md): SS-01, SS-40
    - In [projects-settings-9.md](projects-settings-9.md): PO-03, LP-90, CD-01, AS-3801
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): WM-60, LP-86, SP-AR-1, SP-AR-2
    - In [process-rules-2.md](process-rules-2.md): CS-11
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): PO-43, PO-A4
    - In [threads-lifecycle-10.md](threads-lifecycle-10.md): SP-AR-3, SP-AR-4, SP-AR-5, SP-AR-6, SP-AR-7, SP-AR-8, SP-AR-10, SP-AR-11, SP-AR-41, SP-AR-42, SP-AR-43, SP-AR-47, SP-AR-21, SP-AR-22, SP-AR-23, SP-AR-24, SP-AR-40, SP-AR-25, SP-AR-29, SP-AR-38, SP-AR-34, AS-215, SP-AR-39, SP-AR-32, AS-207, SP-AR-51, SP-AR-53, SP-AR-30, SP-AR-50, SP-AR-46, SP-AR-26, SP-AR-27
    - In [projects-add-10.md](projects-add-10.md): SP-AR-35
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47, MA-1004
    - In [projects-add-13.md](projects-add-13.md): SP-AR-31, SP-AR-56
    - In [pull-requests-agent-cards-4.md](pull-requests-agent-cards-4.md): GC-73
    - In [threads-lifecycle-11.md](threads-lifecycle-11.md): SP-AR-28, SP-AR-48, SP-AR-49, SP-AR-52, AS-206, LO-5, LO-6, MA-116, HM-29, AS-224, SP-AR-54, RD-2108
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [harness-test-recordings.md](harness-test-recordings.md): MA-115
    - In [projects-settings-4.md](projects-settings-4.md): SP-FR-75
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Delete

A delete removes the conversation of a thread. The dialog and the worktree folder of the thread are here, for the thread list and for the page Archive.

<!-- decisions:features TH-18 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-18** (feature, In, chat only, proof: scenario) Delete a thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The menu deletes a thread.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/ArchivedThreadsPanel.tsx`
    - `.repos/t3code/apps/web/src/worktreeCleanup.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadDeletion.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProjectionMaintenance.ts`
    - `.repos/t3code/apps/server/src/storageCleanup.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
  - Acceptance lines
    - In [threads-lifecycle-11.md](threads-lifecycle-11.md): TH-18.31, TH-18.32, TH-18.34, TH-18.35, TH-18.36, TH-18.37, TH-18.38, TH-18.39, TH-18.1, TH-18.2, TH-18.3, TH-18.4, TH-18.5, TH-18.6, TH-18.7, TH-18.8, TH-18.10, TH-18.11, TH-18.12, TH-18.13, TH-18.14, TH-18.15, TH-18.16, TH-18.17, TH-18.18, TH-18.19, TH-18.20, TH-18.21, TH-18.22, TH-18.23, TH-18.24, TH-18.25, TH-18.26, TH-18.27, TH-18.28, TH-18.29, TH-18.30
  - Rows that bear on it
    - In [projects-settings-9.md](projects-settings-9.md): SS-03, SS-A5, PO-03, LP-90, CD-01
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-30
    - In [git-workspace-worktrees-13.md](git-workspace-worktrees-13.md): GC-32
    - In [diffs-files-12.md](diffs-files-12.md): GC-34
    - In [threads-lifecycle-11.md](threads-lifecycle-11.md): LP-87, SP-AR-9, SP-AR-12, SP-AR-13, SP-AR-28, SP-AR-48, SP-AR-49, SP-AR-52, AS-206, RD-2108
    - In [threads-lifecycle-10.md](threads-lifecycle-10.md): SP-AR-6, SP-AR-10, SP-AR-42, SP-AR-43, SP-AR-47, SP-AR-32, AS-207, SP-AR-51
    - In [threads-lifecycle-12.md](threads-lifecycle-12.md): SP-AR-14, SP-AR-15, SP-AR-18, SP-AR-19, SP-AR-44, SP-AR-45, SP-GE-23, SP-AR-36, SP-Q235, SP-AR-16, SP-AR-17, SP-AR-33, SP-AR-37, SP-WT-68, SP-AR-20, AS-205, SP-AR-55, AS-221
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): LP-88, MA-618
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-03
    - In [git-workspace-worktrees-14.md](git-workspace-worktrees-14.md): SP-WT-28
    - In [git-workspace-worktrees-2.md](git-workspace-worktrees-2.md): GC-04
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47
    - In [threads-lifecycle-9.md](threads-lifecycle-9.md): WM-60
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-11
    - In [harness-test-recordings-7.md](harness-test-recordings-7.md): AS-7804, IN-06
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->
