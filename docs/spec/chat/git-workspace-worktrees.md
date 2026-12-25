# The workspace of a thread, branches, Git actions and worktrees

This area decides where the agent of a thread works, and on which branch. It has the choice of the
workspace and of the branch on the home screen, and the way back into a worktree folder that exists. It
has the setup card, which shows how a new worktree folder is made. It has the Git actions of the thread
details card. It also has the page Worktrees of Settings: the place of the folders, the names of the
branches, and the cleanup.

The words are those of the glossaries and of ADR 0049 and ADR 0067. The **working folder** is the folder in
which the agent of a thread works. A **worktree folder** is the folder that Cogwork makes for one branch
name of one Project. The text of the app says "worktree".

## The workspace of a thread

A person decides for each thread if its work is apart from the Project folder. The home screen has the
control, and Settings has the first value. The menu of the control has no UI prototype, so its lines come
from the UI of t3code (CD-04).

<!-- decisions:features GI-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-01** (feature, In, chat only, proof: scenario) Workspace mode for each thread: Local or New worktree · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: For each thread the person selects Local (the main checkout) or New worktree (its own branch and folder).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/BranchToolbarEnvModeSelector.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerShortcuts.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/web/src/lib/draftWorkspaceDefaults.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-2.md](git-workspace-worktrees-2.md): GI-01.1, GI-01.2, GI-01.3, GI-01.4, GI-01.5, GI-01.6, GI-01.7, GI-01.8, GI-01.9, GI-01.10, GI-01.11, GI-01.12, GI-01.13, GI-01.14, GI-01.15, GI-01.16, GI-01.17, GI-01.18, GI-01.19, GI-01.20, GI-01.21, GI-01.22, GI-01.23, GI-01.24, GI-01.25, GI-01.26, GI-01.27, GI-01.28, GI-01.29, GI-01.30, GI-01.31, GI-01.32, GI-01.33, GI-01.34, GI-01.35, GI-01.36, GI-01.37, GI-01.38, GI-01.39, GI-01.40, GI-01.41
  - Rows that bear on it
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-28, GC-19, GC-13, GC-02, GC-11, GC-12, PM-10, PM-21, PM-31
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GC-06
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-05, PF-14
    - In [git-workspace-worktrees-2.md](git-workspace-worktrees-2.md): SP-PR-24, SP-PR-25, SP-TH-23, SP-TH-24, GC-04, GC-07
    - In [composer-send-2.md](composer-send-2.md): KB-48, SP-AP-63
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-Q507, LO-44, SL-03, SP-PR-226, SP-TH-81, SP-TH-112, SP-TH-113, SP-TH-4, SP-PR-280, SP-D19, SP-WT-70, AS-4604, SP-Q208, SP-PR-245, SP-PR-250, SP-PR-277, AS-3808, AS-4620, RD-110, RD-127, RD-129, RD-130, RD-131, RD-151, RD-201, RD-202, RD-203, RD-230, RD-231, RD-1416, RD-1419, RD-1422, RD-2015
    - In [diffs-files-13.md](diffs-files-13.md): MA-906, MA-907
    - In [git-branches-commit-4.md](git-branches-commit-4.md): PF-02
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-267
    - In [process-rules-2.md](process-rules-2.md): CS-06
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The branch and the base branch

A person selects the branch on which a thread works, or the branch from which a new worktree starts. The
branch list has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-02** (feature, In, chat only, proof: scenario) Branch picker and base branch picker · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person selects the branch of the thread and the base branch of a new worktree.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/keybindings.md`
    - `.repos/t3code/apps/web/src/components/BranchPicker.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbarBranchSelector.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerShortcuts.ts`
    - `.repos/t3code/apps/web/src/state/queries.ts`
    - `.repos/t3code/apps/server/src/git/GitWorkflowService.ts`
    - `.repos/t3code/apps/server/src/git/sharedCheckoutGuard.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): GI-02.1
    - In [git-workspace-worktrees-4.md](git-workspace-worktrees-4.md): GI-02.2, GI-02.3, GI-02.4, GI-02.29, GI-02.30, GI-02.31, GI-02.32, GI-02.33, GI-02.5, GI-02.6, GI-02.7, GI-02.8, GI-02.9, GI-02.10, GI-02.11, GI-02.12, GI-02.13, GI-02.14, GI-02.15, GI-02.16, GI-02.17, GI-02.18, GI-02.19, GI-02.20, GI-02.21, GI-02.22, GI-02.23, GI-02.24, GI-02.25, GI-02.26, GI-02.27, GI-02.28
  - Rows that bear on it
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-13, GC-02, PM-21, PM-33
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60, AS-4603
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [composer-send-2.md](composer-send-2.md): SP-AP-63, KB-37
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-18, GC-03
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A second thread in a worktree folder

Work on one branch can need more than one thread. A person starts a new thread in a worktree folder that
exists.

<!-- decisions:features GI-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-03** (feature, In, chat only, proof: scenario) "New thread on (branch)"; previous worktree shortcut · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: "New thread in this worktree" , and `mod+shift+l` for the previous worktree.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/PreviousWorktreeItemContent.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbarEnvModeSelector.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/threadActionMenu.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/composerShortcuts.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActionMenu.ts`
    - `.repos/t3code/apps/web/src/hooks/useHandleNewThread.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-4.md](git-workspace-worktrees-4.md): GI-03.22, GI-03.23, GI-03.24, GI-03.25, GI-03.26, GI-03.27, GI-03.28, GI-03.29, GI-03.1, GI-03.2, GI-03.3, GI-03.4
    - In [git-workspace-worktrees-5.md](git-workspace-worktrees-5.md): GI-03.5, GI-03.6, GI-03.7, GI-03.8, GI-03.9, GI-03.10, GI-03.11, GI-03.12, GI-03.13, GI-03.14, GI-03.15, GI-03.16, GI-03.17, GI-03.18, GI-03.19, GI-03.20, GI-03.21
  - Rows that bear on it
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-03, GC-05
    - In [git-workspace-worktrees-5.md](git-workspace-worktrees-5.md): KB-42, AS-413, LP-75, LP-42, GC-A3, AS-4601
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GC-15
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-13
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The names of the branches

The settings of this part give the form of the branch name of a new worktree.

<!-- decisions:features GI-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-04** (feature, In, chat only, proof: scenario) Branch naming rules (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A fixed prefix (`t3/`), a prefix that the model selects (`feat/`, `fix/`), or custom instructions.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/BranchNamingSettings.tsx`
    - `.repos/t3code/packages/shared/src/git.ts`
    - `.repos/t3code/packages/provider-core/src/server/textGenerationPrompts.ts`
    - `.repos/t3code/packages/provider-core/src/server/textGenerationOperations.ts`
    - `.repos/t3code/apps/server/src/textGeneration/TextGeneration.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-5.md](git-workspace-worktrees-5.md): GI-04.37, GI-04.38, GI-04.39, GI-04.40, GI-04.41, GI-04.42, GI-04.1, GI-04.2, GI-04.3, GI-04.4, GI-04.5, GI-04.6, GI-04.7, GI-04.8, GI-04.9, GI-04.10, GI-04.11, GI-04.12, GI-04.13, GI-04.14, GI-04.15, GI-04.16, GI-04.17, GI-04.18, GI-04.19, GI-04.20, GI-04.21, GI-04.22, GI-04.23, GI-04.24
    - In [git-workspace-worktrees-6.md](git-workspace-worktrees-6.md): GI-04.25, GI-04.26, GI-04.27, GI-04.28, GI-04.29, GI-04.30, GI-04.31, GI-04.32, GI-04.33, GI-04.34, GI-04.35, GI-04.36
  - Rows that bear on it
    - In [diffs-files-6.md](diffs-files-6.md): FS-R1
    - In [git-workspace-worktrees-6.md](git-workspace-worktrees-6.md): GC-14, SP-WT-11, SP-WT-12, SP-WT-13, SP-WT-14, SP-WT-15, SP-WT-16, SP-WT-18, SP-WT-19, SP-WT-83, SP-WT-58, SP-WT-59, SP-WT-17, SP-WT-20, SP-WT-21, SP-WT-22, SP-WT-23, SP-WT-72, SP-WT-95, SP-Q309, SP-Q310, GC-A2, SP-SC-121, AS-4611, AS-4612
    - In [git-branches-commit-10.md](git-branches-commit-10.md): SP-WT-101, SP-WT-85
    - In [git-guards-5.md](git-guards-5.md): SP-FR-134
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [git-workspace-worktrees-7.md](git-workspace-worktrees-7.md): RD-2119
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Commit, push and open a pull request

A person brings the work of a thread to the remote without a terminal. The Git action of the details card
has no UI prototype, so its lines come from the UI of t3code (CD-04). The section "Version Control" of
Settings has a prototype.

<!-- decisions:features GI-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-05** (feature, In, chat only, proof: scenario) Git actions: commit, push, open a pull request · Reason: For each Repository · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: From the thread the person commits, pushes, and opens a pull request. A model writes the messages. Each repository has its own actions.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRepositorySections.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/vcsAction.ts`
    - `.repos/t3code/packages/client-runtime/src/state/gitActions.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
    - `.repos/t3code/apps/server/src/git/linkCreatedPullRequest.ts`
    - `.repos/t3code/apps/server/src/vcs/VcsStatusBroadcaster.ts`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlSettings.tsx`
    - `.repos/t3code/apps/server/src/sourceControl/SourceControlDiscovery.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-7.md](git-workspace-worktrees-7.md): GI-05.40, GI-05.41, GI-05.42, GI-05.43, GI-05.44, GI-05.45, GI-05.46, GI-05.47, GI-05.48, GI-05.49, GI-05.50, GI-05.51, GI-05.52, GI-05.53, GI-05.54, GI-05.55, GI-05.56, GI-05.1, GI-05.2, GI-05.3, GI-05.4, GI-05.5, GI-05.6, GI-05.7, GI-05.8, GI-05.9, GI-05.10, GI-05.11, GI-05.12, GI-05.13, GI-05.14, GI-05.15, GI-05.16, GI-05.17, GI-05.18, GI-05.19, GI-05.20, GI-05.21, GI-05.22
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): GI-05.23, GI-05.24, GI-05.25, GI-05.26, GI-05.27, GI-05.28, GI-05.29, GI-05.30, GI-05.31, GI-05.32, GI-05.33, GI-05.34, GI-05.35, GI-05.36, GI-05.37, GI-05.38, GI-05.39
  - Rows that bear on it
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): FS-D1
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60
    - In [git-branches-commit-12.md](git-branches-commit-12.md): GC-61, GC-62, SP-SC-120
    - In [approvals-questions-12.md](approvals-questions-12.md): GC-63, SP-20
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): SP-SC-12, SP-SC-13, SP-SC-14, SP-SC-15, SP-SC-16, CM-42, SP-SC-78, SP-SC-80, SP-SC-81, SP-SC-107, SP-SC-127, SP-AP-42, AS-4606, AS-4607, LO-39, LO-41, SP-SC-79, SP-SC-106
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): PM-24, MA-905, AS-4605
    - In [git-guards-3.md](git-guards-3.md): GC-71
    - In [diffs-files-3.md](diffs-files-3.md): GC-44
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-33
    - In [git-guards-2.md](git-guards-2.md): SP-AP-41, AS-4803, AS-4804
    - In [diffs-files-4.md](diffs-files-4.md): PM-20
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): AS-4901, AS-4906, RD-1415, RD-1805
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): RD-131
    - In [verification-proof-12.md](verification-proof-12.md): AS-2335
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Initialize Git

A Project does not need a Repository, and a person can want one later. The button has no UI prototype, so
its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-06** (feature, In, chat only, proof: scenario) Initialize Git · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A button runs `git init` in a folder that is not a repository.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/server/src/vcs/VcsProvisioningService.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriver.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): GI-06.1, GI-06.2, GI-06.3, GI-06.4, GI-06.5, GI-06.6, GI-06.7
  - Rows that bear on it
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [git-workspace-worktrees-17.md](git-workspace-worktrees-17.md)
