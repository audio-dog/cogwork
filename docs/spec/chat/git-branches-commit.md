# Worktree commands, branches and commits

This area is about the Git work of a person around a thread. A Project can give its own commands that
make and remove worktree folders, and a person approves them. In a Project with many Repositories, a
person selects those that a worktree folder holds. The agent can move its thread from the Project folder
into a new worktree folder. A person also creates and switches branches, commits from a dialog, and
opens the folder of a thread in an editor. Two settings keep the work near the remote: one for the
default branch, and one for the start of a new worktree.

The words are those of the glossaries and of GC-07: a **Worktree folder** is the folder that Cogwork
makes for one branch name of one Project. In the UI, the words are those of t3code (SP-D21). The branch
picker itself is in GI-02, and the Git actions other than the commit are in GI-05.

## Custom worktree commands

Some Projects need more than `git worktree add`, for example a build folder for each worktree. The
Project file holds the commands, and a person decides if they run.

<!-- decisions:features GI-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-10** (feature, In, chat only, proof: scenario) Custom worktree commands in the settings file · Reason: Changed to In. Uses the offer rule of PJ-09 Change (2026-12-16): A custom worktree command is off until a person turns it on, and the "on" state is for its exact text. Only a `create` command that is off stops the worktree folder. A `remove` command that is off is left out, and Cogwork removes the worktrees itself, as t3code does (read in source, `TaskFolders.ts`). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1710#issuecomment-7784791768) [3](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7784809753)
  - In t3code: `t3.json` gives `create` and `remove` commands. The person approves the exact command text first.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/multi-repo-projects.md`
    - `.repos/t3code/apps/web/src/components/WorktreeLayoutApprovalDialogHost.tsx`
    - `.repos/t3code/apps/web/src/worktreeLayoutApproval.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProjectWorktreeLayoutSettings.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/server/src/workspace/LayoutCommandApprovals.ts`
    - `.repos/t3code/apps/server/src/workspace/LayoutCommandApprovalWrites.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/server/src/project/T3ProjectFileLoader.ts`
    - `.repos/t3code/packages/contracts/src/t3ProjectFile.ts`
  - Acceptance lines
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GI-10.1, GI-10.2, GI-10.3, GI-10.4, GI-10.5, GI-10.6, GI-10.7, GI-10.8, GI-10.9, GI-10.10, GI-10.11, GI-10.12, GI-10.13, GI-10.14, GI-10.15, GI-10.16, GI-10.17, GI-10.18, GI-10.19, GI-10.20, GI-10.21, GI-10.22, GI-10.23, GI-10.24, GI-10.25, GI-10.26, GI-10.27, GI-10.28, GI-10.29, GI-10.30, GI-10.31, GI-10.32, GI-10.33, GI-10.34, GI-10.35, GI-10.36, GI-10.37, GI-10.38, GI-10.39, GI-10.40, GI-10.41, GI-10.42, GI-10.43, GI-10.44, GI-10.45, GI-10.46
  - Rows that bear on it
    - In [git-branches-commit-2.md](git-branches-commit-2.md): FS-D2, AM-07, WM-53, GC-06
    - In [git-branches-commit-3.md](git-branches-commit-3.md): GC-17, NW-06, PF-05, PF-11, PF-12, PF-13, PF-14, PF-15, PF-18, SP-PR-151, SP-PR-152, SP-PR-155, SP-PR-157, SP-PR-158, SP-PR-159, SP-PR-160, SP-PR-161, SP-PR-162, SP-PR-163, SP-PR-170, SP-PR-171
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-172, SP-PR-173, SP-D17, PF-01, PF-02, PF-16, SP-07, SP-PR-164, SP-PR-169, SP-PR-174, SP-PR-175, SP-PR-176, SP-PR-177, SP-PR-178, SP-PR-179, SP-PR-180, SP-PR-7, SP-PR-218, SP-PR-219, SP-PR-220, SP-PR-221, SP-PR-222, SP-PR-224, SP-PR-229, SP-PR-238, SP-PR-251
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): PM-36
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-258, SP-PR-262, SP-PR-264, SP-PR-266, SP-PR-267, SP-PR-269, SP-PR-276, SP-PR-278, SP-Q222, SP-Q223, LO-33, MA-1124, MA-1136, AS-4701, AS-4702, AS-4704, GC-16, SP-WT-92, GC-30, GC-20, AS-3250, SP-Q220, SP-PR-243, WM-A14
    - In [git-branches-commit-6.md](git-branches-commit-6.md): SP-PR-153, SP-PR-154
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Repositories of a worktree folder

A task in a Project with many Repositories touches only some of them. This control has no UI prototype,
so its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-11** (feature, In, chat only, proof: scenario) Select the Repositories that get a worktree · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: In a project with many repositories, the person selects which ones get a worktree.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/multi-repo-projects.md`
    - `.repos/t3code/apps/web/src/components/WorktreeRepositoriesControl.tsx`
    - `.repos/t3code/apps/web/src/hooks/useWorktreeRepositoryChoices.ts`
    - `.repos/t3code/apps/web/src/worktreeRepositoryChoiceStore.ts`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRepositorySections.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/threadRepositories.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceFolders.ts`
  - Acceptance lines
    - In [git-branches-commit-6.md](git-branches-commit-6.md): GI-11.1, GI-11.2, GI-11.3, GI-11.4, GI-11.5, GI-11.6, GI-11.7, GI-11.8, GI-11.9, GI-11.10, GI-11.11, GI-11.12, GI-11.13, GI-11.14, GI-11.15, GI-11.16, GI-11.17, GI-11.18, GI-11.19, GI-11.20, GI-11.21, GI-11.22, GI-11.23, GI-11.24, GI-11.25, GI-11.26, GI-11.27, GI-11.28, GI-11.29, GI-11.30, GI-11.31, GI-11.32, GI-11.33, GI-11.34, GI-11.35, GI-11.36, GI-11.37, GI-11.38
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GI-11.39, GI-11.40, GI-11.41, GI-11.42
  - Rows that bear on it
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): FS-D1
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-02, GC-11, GC-22, PM-28, PM-32, PF-08, PM-31, GC-12, GC-13, GC-19, PM-02, PM-10, PM-17, PM-18, PM-19, PM-21, PM-33, PM-A3, SP-PR-217, GC-A4, SP-PR-272, AS-5004
    - In [diffs-files-4.md](diffs-files-4.md): PM-20
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-07
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent moves its thread into a new worktree

A thread that started in the Project folder can become larger than planned. The agent then moves it, and
the conversation continues in the new folder.

<!-- decisions:features GI-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-12** (feature, In, chat only, proof: scenario) The agent moves its thread into a new worktree (T) · Reason: Changed to In. `t3_worktree_handoff` Change (2026-12-15): `thread-move` moves a Local thread into a new worktree folder. It refuses a thread that is in a worktree folder or a Scratch folder, and a branch name that exists. Changes that are not committed are not copied. The call ends the Harness process, and the next process starts in the new folder and resumes the Session (PO-23). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7747664764)
  - In t3code: An agent moves its thread into a worktree and merges back (`t3_worktree_handoff`, `merge_back`).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/WorktreeMcpService.ts`
    - `.repos/t3code/packages/contracts/src/worktreeMcp.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/worktree/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/worktree/handlers.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/server/src/project/ProjectSetupScriptRunner.ts`
  - Acceptance lines
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GI-12.1, GI-12.2, GI-12.3, GI-12.4, GI-12.5, GI-12.6, GI-12.7, GI-12.8, GI-12.9, GI-12.10, GI-12.11
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GI-12.12, GI-12.13, GI-12.14, GI-12.15, GI-12.16
  - Rows that bear on it
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2, GC-21, GC-A5, PO-23, MA-601, HT-902, GC-10, SP-WT-94, AS-4703
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-13, GC-19, PM-21, PM-31, GC-02, GC-11
    - In [git-branches-commit-3.md](git-branches-commit-3.md): GC-17, PF-11, PF-13
    - In [git-branches-commit-2.md](git-branches-commit-2.md): AM-07
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-07
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-269
    - In [harness-test-cases-2.md](harness-test-cases-2.md): HC-14
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The default branch stays current

A person who starts work from an old default branch gets conflicts later.

<!-- decisions:features GI-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-13** (feature, In, chat only, proof: scenario) Keep the default branch current (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A setting fast-forwards a clean default-branch checkout from its upstream.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/server/src/serverRuntimeStartup.ts`
    - `.repos/t3code/apps/server/src/vcs/VcsStatusBroadcaster.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GI-13.1, GI-13.2, GI-13.3, GI-13.4, GI-13.5, GI-13.6, GI-13.7, GI-13.8, GI-13.9, GI-13.10, GI-13.11, GI-13.12, GI-13.13, GI-13.14, GI-13.15, GI-13.16
  - Rows that bear on it
    - In [diffs-files-6.md](diffs-files-6.md): FS-R1
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GC-15, SP-SC-3, SP-SC-4, SP-SC-76
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [git-branches-commit-9.md](git-branches-commit-9.md): SP-SC-5, SP-SC-11, SP-SC-103, SP-SC-115, SP-SC-128, SP-SC-104
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The guard on a branch switch

Threads that share a folder share its branch. The guard protects the thread that works. It has no UI
prototype, so its words come from the UI of t3code (CD-04).

<!-- decisions:features GI-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-14** (feature, In, chat only, proof: scenario) Branch switch guard · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Threads that share a checkout share its branch. t3code blocks a branch switch while one runs.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/server/src/git/sharedCheckoutGuard.ts`
    - `.repos/t3code/apps/server/src/ws.ts`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/BranchToolbarBranchSelector.tsx`
  - Acceptance lines
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GI-14.1, GI-14.2, GI-14.3, GI-14.4, GI-14.5, GI-14.6, GI-14.7, GI-14.8
  - Rows that bear on it
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-18, GC-03, GC-05
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Open in an editor

A person reads or changes the files of a thread in the editor that they know.

<!-- decisions:features GI-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-15** (feature, In, chat only, proof: scenario) Open in an editor · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A picker opens the folder or a file in an installed editor or the file manager. A shortcut opens the favourite editor.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/OpenInPicker.tsx`
    - `.repos/t3code/apps/web/src/components/chat/OpenInPicker.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/OpenInPickerShortcut.ts`
    - `.repos/t3code/apps/web/src/components/editorIcons.ts`
    - `.repos/t3code/apps/web/src/editorPreferences.ts`
    - `.repos/t3code/apps/web/src/editorLabels.ts`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/packages/contracts/src/editor.ts`
    - `.repos/t3code/apps/server/src/process/externalLauncher.ts`
    - `.repos/t3code/apps/web/src/components/files/FilePreviewPanel.tsx`
  - Acceptance lines
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GI-15.1, GI-15.2, GI-15.3, GI-15.4, GI-15.5, GI-15.6, GI-15.7, GI-15.8, GI-15.9, GI-15.10, GI-15.11, GI-15.12, GI-15.13, GI-15.14, GI-15.15, GI-15.16
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): SP-Q511
    - In [git-branches-commit-9.md](git-branches-commit-9.md): KB-2, LP-293
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [git-branches-commit-10.md](git-branches-commit-10.md): SP-AP-38
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A worktree that starts from the remote branch

A new worktree can start from the newest commit of the team, and not from an old local branch. The row in
Settings has a UI prototype. The switch in the picker has none, so its lines come from the UI of t3code
(CD-04).

<!-- decisions:features GI-16 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-16** (feature, In, chat only, proof: scenario) Start a worktree from the remote branch (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A "Start from remote" switch on a base branch, and a setting "Start new worktrees from remote by default".
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/BranchPicker.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbarBranchSelector.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/WorktreesSettings.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSelection.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-branches-commit-10.md](git-branches-commit-10.md): GI-16.1, GI-16.2, GI-16.3, GI-16.4, GI-16.5, GI-16.6, GI-16.7, GI-16.8, GI-16.9, GI-16.10, GI-16.11, GI-16.12, GI-16.13, GI-16.14, GI-16.15, GI-16.16, GI-16.17, GI-16.18, GI-16.19
  - Rows that bear on it
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-13
    - In [git-branches-commit-10.md](git-branches-commit-10.md): SP-WT-3, SP-WT-7, SP-WT-57, SP-WT-101, SP-WT-85
    - In [git-branches-commit-8.md](git-branches-commit-8.md): SP-WT-94
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [git-branches-commit-13.md](git-branches-commit-13.md)
