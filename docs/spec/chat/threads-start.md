# The start of a thread, and the frame of the sidebar

This area is the way into the chat. It has the home screen, where a person starts a thread, and the two
kinds of thread: one with a Project, and one with no Project. It has the recovery of a thread whose
folder is gone from the disk. It also has the frame of the left sidebar: the sections of the thread
list, the footer, and the width of the sidebar. The rows of the list, their status and their actions are
in the other thread areas.

The words are those of the glossaries. A **Scratch folder** is the folder of a thread with no Project
(ADR 0060).

## New thread

The home screen is the place where a person writes the first message of a thread. This feature is the
start of each other feature of the chat.

<!-- decisions:features TH-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-01** (feature, In, chat only, proof: scenario) New thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A button or shortcut opens a draft. The person selects a project when more than one is open.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadHeader.tsx`
    - `.repos/t3code/apps/web/src/shortcuts/chatRouteCommands.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/lib/chatThreadActions.ts`
    - `.repos/t3code/apps/web/src/lib/moveDraftToProject.ts`
    - `.repos/t3code/apps/web/src/routes/_chat.index.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/DraftHeroHeadline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/DraftHeroProjectHeading.tsx`
    - `.repos/t3code/apps/web/src/components/NoProjectsHero.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/packages/shared/src/usageLimits.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerUsageLimits.tsx`
  - Acceptance lines
    - In [threads-start-2.md](threads-start-2.md): TH-01.1, TH-01.2, TH-01.3, TH-01.4, TH-01.5, TH-01.6, TH-01.7, TH-01.8, TH-01.9, TH-01.10, TH-01.11, TH-01.12, TH-01.13, TH-01.14, TH-01.15, TH-01.19, TH-01.20, TH-01.21, TH-01.22, TH-01.23, TH-01.24, TH-01.25, TH-01.26, TH-01.27, TH-01.28, TH-01.30, TH-01.31, TH-01.32, TH-01.33, TH-01.52, TH-01.53, TH-01.34, TH-01.35, TH-01.36, TH-01.37, TH-01.48, TH-01.49, TH-01.50, TH-01.51, TH-01.54, TH-01.38, TH-01.39, TH-01.40, TH-01.41, TH-01.42, TH-01.43, TH-01.44, TH-01.45, TH-01.46, TH-01.47
  - Rows that bear on it
    - In [threads-start-2.md](threads-start-2.md): LP-2, LP-56
    - In [threads-sidebar-tools-3.md](threads-sidebar-tools-3.md): LP-16
    - In [threads-start-3.md](threads-start-3.md): LP-114, LP-115, LP-116, LP-118, LP-119, LP-G3, RD-908, AS-105, KB-15, AS-109, RD-633, AS-7115
    - In [projects-add-10.md](projects-add-10.md): LP-117, SP-PR-17
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-28
    - In [models-picker-permissions-10.md](models-picker-permissions-10.md): SP-03
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D2, LP-D4
    - In [threads-sidebar-tools-4.md](threads-sidebar-tools-4.md): LP-13
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): LP-15
    - In [composer-send-2.md](composer-send-2.md): LP-279, RD-1036
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): SP-PR-200
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-81, SP-PR-226
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): KB-13, KB-14
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622
    - In [threads-sidebar-tools-11.md](threads-sidebar-tools-11.md): LP-128
    - In [projects-settings-12.md](projects-settings-12.md): SP-TH-84, AS-6803
    - In [projects-settings-11.md](projects-settings-11.md): HA-23
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): AS-108, AS-110
    - In [models-list-meter-6.md](models-list-meter-6.md): SP-TH-83
    - In [out-of-scope-groups-2.md](out-of-scope-groups-2.md): RD-632, RD-816
    - In [deletion-desktop.md](deletion-desktop.md): AS-7404, MA-305
    - In [process-rules.md](process-rules.md): AS-7901
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A thread with no Project

A person can ask a question, or do small work, that belongs to no Project.

<!-- decisions:features TH-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-02** (feature, In, chat only, proof: scenario) Thread without a Project (scratch folder) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `mod+alt+n` starts a thread in a scratch folder. Git controls are hidden.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/hooks/useScratchProject.ts`
    - `.repos/t3code/apps/web/src/components/chat/DraftHeroHeadline.tsx`
    - `.repos/t3code/apps/web/src/shortcuts/chatRouteCommands.ts`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatHeader.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/packages/client-runtime/src/operations/projects.ts`
    - `.repos/t3code/packages/client-runtime/src/state/projects.ts`
    - `.repos/t3code/apps/server/src/project/ManagedProjectFolders.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/apps/web/src/components/NoProjectsHero.tsx`
  - Acceptance lines
    - In [threads-start-3.md](threads-start-3.md): TH-02.1, TH-02.2, TH-02.3, TH-02.4, TH-02.5, TH-02.6, TH-02.7, TH-02.8, TH-02.9, TH-02.10, TH-02.11, TH-02.12, TH-02.13, TH-02.14, TH-02.15, TH-02.16, TH-02.17, TH-02.18, TH-02.19, TH-02.24, TH-02.25, TH-02.20, TH-02.21, TH-02.22, TH-02.23
  - Rows that bear on it
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CM-41
    - In [threads-start-3.md](threads-start-3.md): PM-13, LP-118, LP-119, PM-16, LP-G3, AS-105, KB-16
    - In [projects-add-10.md](projects-add-10.md): LP-117
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): LP-48
    - In [diffs-files-3.md](diffs-files-3.md): GC-41
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): SET-06
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SL-03
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [settings-frame-14.md](settings-frame-14.md): RD-309
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): RD-410
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [threads-panel-3.md](threads-panel-3.md): LP-49
    - In [threads-panel-4.md](threads-panel-4.md): AS-104
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): AS-108
    - In [threads-sidebar-tools-11.md](threads-sidebar-tools-11.md): LP-128
    - In [composer-send-4.md](composer-send-4.md): LP-230
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A thread with no Project becomes a Project

Work that started with no Project can grow, and a person then wants it as a Project.

<!-- decisions:features TH-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-03** (feature, In, chat only, proof: scenario) Turn a scratch thread into a Project · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The thread menu makes the scratch folder a project.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/server/src/project/ThreadWorkspaceService.ts`
    - `.repos/t3code/apps/server/src/project/ManagedProjectFolders.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
  - Acceptance lines
    - In [threads-start-3.md](threads-start-3.md): TH-03.1, TH-03.2
    - In [threads-start-4.md](threads-start-4.md): TH-03.3, TH-03.4, TH-03.5, TH-03.6, TH-03.7, TH-03.8, TH-03.9
  - Rows that bear on it
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CM-41
    - In [threads-start-4.md](threads-start-4.md): PM-14, LP-83
    - In [projects-add-2.md](projects-add-2.md): PM-05
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): MA-618
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Send, then write the next thread

A person with many tasks can start many threads one after the other.

<!-- decisions:features TH-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-04** (feature, In, chat only, proof: scenario) Send, then open a new draft with the same settings · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `Cmd/Ctrl+Enter` sends the new thread and opens a new draft with the same settings.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
    - `.repos/t3code/apps/web/src/composer-logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/composerDraftStore.ts`
    - `.repos/t3code/apps/web/src/lib/chatThreadActions.ts`
  - Acceptance lines
    - In [threads-start-4.md](threads-start-4.md): TH-04.1, TH-04.2, TH-04.3, TH-04.4, TH-04.5, TH-04.6, TH-04.9, TH-04.10, TH-04.11, TH-04.12, TH-04.13, TH-04.14, TH-04.15, TH-04.16
  - Rows that bear on it
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [composer-send-3.md](composer-send-3.md): SP-KB-217, SP-CH-3
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [threads-start-4.md](threads-start-4.md): KB-46, KB-47, AS-107
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-TH-81
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The folder of a thread is gone

A person can move or remove a folder outside Cogwork. This feature lets the thread continue. The warning
and its dialogs have no UI prototype, so their lines come from the UI of t3code (CD-04).

<!-- decisions:features TH-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-07** (feature, In, chat only, proof: scenario) Recovery when the folder of a thread is gone · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: A turn fails because its folder is gone. The thread shows Check again, Change project folder, Continue without project.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/chat/ThreadWorkspaceDialog.tsx`
    - `.repos/t3code/apps/web/src/state/threadWorkspace.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/packages/contracts/src/orchestrationV2.ts`
    - `.repos/t3code/packages/client-runtime/src/state/filesystem.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderSessionManager.ts`
    - `.repos/t3code/apps/server/src/project/ThreadWorkspaceService.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
    - `.repos/t3code/apps/server/src/workspace/restoreMissingWorktree.ts`
  - Acceptance lines
    - In [threads-start-4.md](threads-start-4.md): TH-07.1, TH-07.2, TH-07.3, TH-07.4, TH-07.5, TH-07.6, TH-07.7, TH-07.8, TH-07.9, TH-07.10
    - In [threads-start-5.md](threads-start-5.md): TH-07.11, TH-07.12, TH-07.13, TH-07.14, TH-07.15, TH-07.16, TH-07.17, TH-07.18, TH-07.19, TH-07.20, TH-07.21, TH-07.22, TH-07.23, TH-07.24, TH-07.25, TH-07.26, TH-07.27, TH-07.28, TH-07.29, TH-07.30, TH-07.31, TH-07.32, TH-07.36, TH-07.37, TH-07.33, TH-07.34, TH-07.35
  - Rows that bear on it
    - In [projects-add-8.md](projects-add-8.md): PM-09
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-12
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-16
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GC-06
    - In [projects-add-9.md](projects-add-9.md): SP-PR-271, AS-101
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CM-41
    - In [threads-start-3.md](threads-start-3.md): PM-13, PM-16
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [projects-add-2.md](projects-add-2.md): PM-05
    - In [threads-start-5.md](threads-start-5.md): RD-551
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [git-guards-4.md](git-guards-4.md): MA-517, AS-4609
    - In [projects-add-3.md](projects-add-3.md): SP-TH-79
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [threads-start-8.md](threads-start-8.md)
