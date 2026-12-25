# Git workspace worktrees: the next sections of the area (part 17)

This file continues [git-workspace-worktrees.md](git-workspace-worktrees.md). It holds the next sections
of that file.

## The setup card

A new worktree folder can take time, and it can fail. The card shows where the setup is, and it gives the
person the next step.

<!-- decisions:features GI-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-07** (feature, In, chat only, proof: scenario) Worktree setup card · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The thread shows the progress of the setup actions for a new worktree. The agent starts at once or waits.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/t3-json.md`
    - `.repos/t3code/apps/web/src/components/chat/WorktreeSetupCard.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useWorktreeSetup.ts`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineWorkGroupRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/MessagesTimeline.logic.ts`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/packages/client-runtime/src/worktreeSetup.ts`
    - `.repos/t3code/packages/contracts/src/worktreeSetup.ts`
    - `.repos/t3code/apps/server/src/project/WorktreeSetupTracker.ts`
    - `.repos/t3code/apps/server/src/project/ProjectSetupScriptRunner.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): GI-07.29, GI-07.30, GI-07.31, GI-07.1, GI-07.2, GI-07.3, GI-07.4, GI-07.5, GI-07.6, GI-07.7, GI-07.8, GI-07.9, GI-07.10, GI-07.11, GI-07.12, GI-07.13, GI-07.14, GI-07.15, GI-07.16, GI-07.17, GI-07.18, GI-07.19, GI-07.20, GI-07.21, GI-07.22, GI-07.23, GI-07.24, GI-07.25, GI-07.26, GI-07.27, GI-07.28
  - Rows that bear on it
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GC-06
    - In [git-branches-commit-3.md](git-branches-commit-3.md): GC-17, NW-06, PF-13, PF-18
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): LP-242, PF-10, SP-A2, NW-A5, SP-PR-105
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-07
    - In [git-guards-4.md](git-guards-4.md): MA-517, AS-4609
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-16, SP-PR-269
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): SP-PR-106, SP-PR-208, MA-1112, AS-4608, AS-4610, RD-128, RD-204, RD-409, RD-1642
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): RD-130, RD-230, RD-1419
    - In [approvals-questions-6.md](approvals-questions-6.md): RD-2102
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The settings of a new worktree

The settings of this part give the place and the content of a new worktree folder.

<!-- decisions:features GI-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-08** (feature, In, chat only, proof: scenario) Worktree settings · Reason: Fast checkout is Labs: Later · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Location of worktrees, submodules, sparse checkout, fast checkout on macOS (Labs).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/WorktreesSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/StorageSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/AdvancedSettings.tsx`
    - `.repos/t3code/packages/contracts/src/t3ProjectFile.ts`
    - `.repos/t3code/apps/server/src/worktreesDirectory.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): GI-08.35, GI-08.36, GI-08.37, GI-08.38, GI-08.1, GI-08.2, GI-08.3, GI-08.4, GI-08.5, GI-08.6, GI-08.7, GI-08.8, GI-08.9, GI-08.10, GI-08.11, GI-08.12, GI-08.13, GI-08.14, GI-08.15, GI-08.16, GI-08.17, GI-08.18, GI-08.19, GI-08.20, GI-08.21, GI-08.22, GI-08.23, GI-08.24, GI-08.25, GI-08.26, GI-08.27, GI-08.28, GI-08.29, GI-08.30, GI-08.31, GI-08.32, GI-08.33, GI-08.34
  - Rows that bear on it
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): FS-R3, SP-WT-4, SP-WT-5, RD-409
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GC-10
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-05
    - In [git-branches-commit-10.md](git-branches-commit-10.md): SP-WT-3, SP-WT-57, SP-WT-85
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): SP-WT-8, SP-WT-9, SP-WT-10, SP-WT-82, SP-WT-80, SP-WT-1, SP-WT-2, SP-WT-6, SP-WT-24, SP-WT-55, SP-WT-56, SP-WT-79, SP-WT-81, SP-WT-90, SP-WT-98, SP-WT-99, SP-D21, QG-3, AS-4613, RD-332, RD-410, RD-730, RD-1423
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-WT-70, SP-D19, SP-PR-277
    - In [git-workspace-worktrees-6.md](git-workspace-worktrees-6.md): SP-WT-72
    - In [git-branches-commit-4.md](git-branches-commit-4.md): PF-02
    - In [git-branches-commit-5.md](git-branches-commit-5.md): MA-1136
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [git-workspace-worktrees-7.md](git-workspace-worktrees-7.md): RD-2119
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The cleanup of worktree folders

Threads and Runs make many folders. The cleanup removes those that no person needs, and it reports what it
did.

<!-- decisions:features GI-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-09** (feature, In, chat only, proof: scenario) Worktree cleanup · Reason: Change (2026-12-16): **The cleanup override of a Project (GC-31) is in the app only (PF-06).** A pull must not delete worktree folders. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1710#issuecomment-7784791768) [3](https://github.com/audio-dog/cogwork/issues/1530#issuecomment-7784809753)
  - In t3code: Rules delete old worktrees (inactive days, merged pull request, settled thread). Delete now shows what it removed and kept. Local changes are safe.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/StorageSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/FoldedSettingsSection.tsx`
    - `.repos/t3code/apps/web/src/components/settings/AdvancedSettings.tsx`
    - `.repos/t3code/packages/shared/src/projectSettings.ts`
    - `.repos/t3code/apps/server/src/storageCleanup.ts`
    - `.repos/t3code/apps/server/src/worktreesDirectory.ts`
    - `.repos/t3code/apps/server/src/vcs/worktreeRemoval.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/apps/web/src/hooks/useThreadActions.ts`
  - Acceptance lines
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): GI-09.92, GI-09.93, GI-09.94, GI-09.95, GI-09.96, GI-09.97, GI-09.98, GI-09.99, GI-09.100, GI-09.101
    - In [git-workspace-worktrees-12.md](git-workspace-worktrees-12.md): GI-09.102, GI-09.103, GI-09.104, GI-09.105, GI-09.106, GI-09.107, GI-09.108, GI-09.109, GI-09.110, GI-09.111, GI-09.112, GI-09.113, GI-09.114, GI-09.115, GI-09.116, GI-09.117, GI-09.118, GI-09.119, GI-09.120, GI-09.1, GI-09.2, GI-09.3, GI-09.4, GI-09.5, GI-09.6, GI-09.7, GI-09.8, GI-09.9, GI-09.10, GI-09.11, GI-09.12, GI-09.13, GI-09.14, GI-09.15, GI-09.16, GI-09.17, GI-09.18, GI-09.19, GI-09.20, GI-09.21, GI-09.22, GI-09.23, GI-09.24, GI-09.25, GI-09.26, GI-09.27, GI-09.28, GI-09.29, GI-09.30, GI-09.31, GI-09.32, GI-09.33, GI-09.34, GI-09.35, GI-09.36, GI-09.37, GI-09.38, GI-09.39, GI-09.40, GI-09.41, GI-09.42, GI-09.43, GI-09.44, GI-09.45, GI-09.46, GI-09.47, GI-09.48, GI-09.49, GI-09.50
    - In [git-workspace-worktrees-13.md](git-workspace-worktrees-13.md): GI-09.51, GI-09.52, GI-09.53, GI-09.54, GI-09.55, GI-09.56, GI-09.57, GI-09.58, GI-09.59, GI-09.60, GI-09.61, GI-09.62, GI-09.63, GI-09.64, GI-09.65, GI-09.66, GI-09.67, GI-09.68, GI-09.69, GI-09.70, GI-09.71, GI-09.72, GI-09.73, GI-09.74, GI-09.75, GI-09.76, GI-09.77, GI-09.78, GI-09.79, GI-09.80, GI-09.81, GI-09.82, GI-09.83, GI-09.84, GI-09.85, GI-09.86, GI-09.87, GI-09.88, GI-09.89, GI-09.90, GI-09.91
  - Rows that bear on it
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-30, GC-16, SP-WT-92
    - In [git-workspace-worktrees-13.md](git-workspace-worktrees-13.md): GC-31, GC-32, PF-06, SP-WT-86, SP-WT-88, SP-WT-25
    - In [diffs-files-12.md](diffs-files-12.md): GC-34
    - In [git-workspace-worktrees-14.md](git-workspace-worktrees-14.md): SP-WT-26, SP-WT-28, SP-WT-29, SP-WT-30, SP-WT-31, SP-WT-32, SP-WT-33, SP-WT-34, SP-WT-35, SP-WT-36, SP-WT-37, SP-WT-38, SP-WT-39, SP-WT-40, SP-WT-41, SP-WT-42, SP-WT-43, SP-WT-44, SP-WT-45, SP-WT-46, SP-WT-47, SP-WT-48, SP-WT-49, SP-WT-50, SP-WT-51
    - In [git-workspace-worktrees-15.md](git-workspace-worktrees-15.md): SP-WT-52, SP-WT-53, GC-33, LO-50, LO-51, SP-Q307, SP-Q308, SP-WT-27, SP-WT-54, SP-WT-60, SP-WT-61, SP-WT-62, SP-WT-63, SP-WT-64, SP-WT-65, SP-WT-66, SP-WT-67, SP-WT-71, SP-WT-73, SP-WT-74, SP-WT-75, SP-WT-76, SP-WT-77, SP-WT-78, SP-WT-84, SP-WT-87, SP-WT-89, SP-WT-91, SP-WT-93, SP-WT-96
    - In [git-workspace-worktrees-2.md](git-workspace-worktrees-2.md): GC-04
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-03
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): SP-WT-2, SP-WT-99, SP-D21, QG-3, RD-332, RD-730
    - In [git-branches-commit-10.md](git-branches-commit-10.md): SP-WT-85
    - In [git-workspace-worktrees-16.md](git-workspace-worktrees-16.md): SP-WT-97, AS-4602, AS-4614, AS-4615, AS-4616, AS-4617, AS-4618, AS-4619, SS-22, SP-D15, AS-3224, AS-3806, AS-4621, AS-4622, RD-1424, RD-1752
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-11, SP-PR-158
    - In [git-guards-5.md](git-guards-5.md): SP-FR-226
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): RD-409
    - In [git-workspace-worktrees-7.md](git-workspace-worktrees-7.md): RD-2119
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A row that a later row replaced

This row belongs to no feature. Its words name the row that has its place.

<!-- decisions:rows SP-WT-100 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SP-WT-100** (decision, shared, proof: none, replaced by SP-WT-101) Replaced by SP-WT-101. · Reason: The code permits each key that a Project can override. PF-05 does not list them: see SP-WT-101. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-worktrees-audit-additions.md) [2](https://github.com/audio-dog/cogwork/issues/1764#issuecomment-7849488052)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
