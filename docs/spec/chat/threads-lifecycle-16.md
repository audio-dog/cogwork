# Threads lifecycle: the next sections of the area (part 16)

This file continues [threads-lifecycle.md](threads-lifecycle.md). It holds the next sections of that
file.

## Automatic settlement

Threads that nobody uses leave the open list with no act of a person. The section "Auto-settle" of the page Threads has the settings.

<!-- decisions:features TH-19 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-19** (feature, In, chat only, proof: scenario) Automatic settlement (7 days; pull request merged or closed) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The server settles a thread after 7 days with no activity, or when its pull request merges or closes. One thread can be exempt.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadSettlementService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/PullRequestSyncReactor.ts`
    - `.repos/t3code/packages/shared/src/threadPullRequests.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
  - Acceptance lines
    - In [threads-lifecycle-12.md](threads-lifecycle-12.md): TH-19.43, TH-19.44, TH-19.45, TH-19.46, TH-19.47, TH-19.48, TH-19.49, TH-19.50, TH-19.51, TH-19.52, TH-19.53, TH-19.56, TH-19.57, TH-19.58, TH-19.59, TH-19.63, TH-19.64, TH-19.65, TH-19.66, TH-19.1, TH-19.2, TH-19.3, TH-19.4, TH-19.5, TH-19.6, TH-19.7, TH-19.8, TH-19.9, TH-19.10, TH-19.11, TH-19.12
    - In [threads-lifecycle-13.md](threads-lifecycle-13.md): TH-19.13, TH-19.14, TH-19.15, TH-19.16, TH-19.17, TH-19.18, TH-19.19, TH-19.20, TH-19.21, TH-19.22, TH-19.23, TH-19.24, TH-19.25, TH-19.26, TH-19.27, TH-19.28, TH-19.29, TH-19.30, TH-19.31, TH-19.32, TH-19.33, TH-19.34, TH-19.35, TH-19.36, TH-19.37, TH-19.39, TH-19.40, TH-19.41, TH-19.42, TH-19.60, TH-19.61, TH-19.62
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40
    - In [projects-settings-9.md](projects-settings-9.md): PO-03
    - In [threads-lifecycle-13.md](threads-lifecycle-13.md): SP-TH-122, SP-TH-58, SP-TH-60, SP-TH-62, SP-TH-63, SP-TH-64, SP-TH-65, SP-TH-66, SP-TH-78, AS-202, SP-TH-115, SP-TH-116, SP-TH-1, SP-TH-98, SP-TH-100
    - In [terminal-actions-3.md](terminal-actions-3.md): SP-TH-59, SP-TH-61, SP-TH-88, WR-Q12, WR-31
    - In [git-guards-3.md](git-guards-3.md): GC-71
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-72
    - In [threads-lifecycle-4.md](threads-lifecycle-4.md): LP-89
    - In [threads-lifecycle-14.md](threads-lifecycle-14.md): SP-TH-137, SP-TH-132, AS-208, AS-222, LO-45, LO-46
    - In [settings-frame-9.md](settings-frame-9.md): AS-209
    - In [models-picker-permissions-4.md](models-picker-permissions-4.md): SP-TH-2, SP-TH-128
    - In [projects-add-21.md](projects-add-21.md): SP-TH-102
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-TH-118
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-4, LO-44
    - In [models-picker-permissions-11.md](models-picker-permissions-11.md): SP-TH-5
    - In [models-picker-permissions-5.md](models-picker-permissions-5.md): SP-TH-6
    - In [settings-appearance-18.md](settings-appearance-18.md): SP-TH-103
    - In [models-picker-permissions-6.md](models-picker-permissions-6.md): AS-210, SP-TH-93
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-132
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47, MA-1004
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): SP-PR-208
    - In [projects-add-17.md](projects-add-17.md): SP-PR-107, SP-PR-108
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [verification-proof-3.md](verification-proof-3.md): AS-2316
    - In [pull-requests-agent-cards-4.md](pull-requests-agent-cards-4.md): GC-73
    - In [pull-requests-link-8.md](pull-requests-link-8.md): AS-226
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): RD-2117
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Unread

The mark for an unread thread shows a person where a result waits. The line in the timeline shows where the new content starts.

<!-- decisions:features TH-21 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-21** (feature, In, chat only, proof: scenario) Mark unread, with a line for new content · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The menu marks a thread unread. The thread shows a line where new content starts.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadVisitWatermark.tsx`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadVisits.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadStatus.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/web/src/uiStateStore.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
  - Acceptance lines
    - In [threads-lifecycle-14.md](threads-lifecycle-14.md): TH-21.13, TH-21.14, TH-21.15, TH-21.16, TH-21.17, TH-21.18, TH-21.1, TH-21.2, TH-21.3, TH-21.4, TH-21.5, TH-21.6, TH-21.7, TH-21.8, TH-21.9, TH-21.10, TH-21.11
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40, LP-88, MA-618
    - In [threads-lifecycle-14.md](threads-lifecycle-14.md): LP-53, LP-64, LP-81, LP-67, AS-216
    - In [notifications-3.md](notifications-3.md): SL-37
    - In [terminal-actions-3.md](terminal-actions-3.md): WR-Q12
    - In [approvals-questions-11.md](approvals-questions-11.md): WR-47
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): MA-629
    - In [search-activity-2.md](search-activity-2.md): SS-40
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this build

These features of the subject have a different answer than In.

<!-- decisions:out-of-scope TH-20, TH-22 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-20** (feature, Later, chat only, proof: none, the answer is Later) Drag across Settle buttons · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person drags from one Settle button across more threads.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/Sidebar.drag.ts`
- **TH-22** (feature, Later, chat only, proof: none, the answer is Later) Select many threads · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person selects more than one thread and applies one action to all. Changed: A selection of threads can now join a group (
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/threadSelectionStore.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
