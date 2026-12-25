# Guards for Git, and the state of the remote

This area holds what keeps a branch and its folder correct while a person and agents work on it. A
person pulls a branch that is behind, and Cogwork asks before an action on the default branch. The
thread shows when its folder moved to a different branch, and the agent gets the task to resolve the
conflicts of a pull request. A worktree folder that cleanup removed comes back. The last two parts are
reads: the agent looks at its worktree, and the daemon fetches the state of the remote at an interval.
The commit dialog, the branch picker and the cleanup itself are in the other files of the Git areas.

## Pull

A pull brings the commits of the remote into the folder of the thread.

<!-- decisions:features GI-19 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-19** (feature, In, chat only, proof: scenario) Pull when the branch is behind (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: When the branch is behind its upstream, the Git action is Pull. A diverged branch shows a hint only.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/GitActionsControl.logic.ts`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadRepositorySections.tsx`
    - `.repos/t3code/apps/web/src/state/sourceControlActions.ts`
    - `.repos/t3code/packages/client-runtime/src/state/gitActions.ts`
    - `.repos/t3code/apps/server/src/ws.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
    - `.repos/t3code/apps/server/src/vcs/VcsStatusBroadcaster.ts`
  - Acceptance lines
    - In [git-guards-2.md](git-guards-2.md): GI-19.1, GI-19.2, GI-19.3, GI-19.4, GI-19.5, GI-19.6, GI-19.7, GI-19.8, GI-19.9, GI-19.10, GI-19.11, GI-19.12, GI-19.13, GI-19.14
  - Rows that bear on it
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1, GC-44
    - In [git-guards-2.md](git-guards-2.md): AS-4803, SP-AP-41
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GC-15
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905, AS-4605
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The default branch

The question stops a push to the default branch that a person did not intend.

<!-- decisions:features GI-20 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-20** (feature, In, chat only, proof: scenario) Default branch guard (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A commit, push, or pull request on the default branch asks first. The person continues, or selects "Check out feature branch & continue".
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/GitActionsControl.logic.ts`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/gitActions.ts`
    - `.repos/t3code/packages/shared/src/git.ts`
    - `.repos/t3code/apps/server/src/ws.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/git/sharedCheckoutGuard.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-guards-2.md](git-guards-2.md): GI-20.1, GI-20.2, GI-20.3, GI-20.4, GI-20.5, GI-20.6, GI-20.7, GI-20.8, GI-20.9, GI-20.10, GI-20.11, GI-20.12, GI-20.13, GI-20.14, GI-20.15, GI-20.16, GI-20.17
  - Rows that bear on it
    - In [git-branches-commit-12.md](git-branches-commit-12.md): GC-62, GC-61
    - In [approvals-questions-12.md](approvals-questions-12.md): SP-20
    - In [git-guards-2.md](git-guards-2.md): AS-4803, AS-4804, SP-AP-41
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-18
    - In [git-branches-commit-11.md](git-branches-commit-11.md): AS-4801, GC-60
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The branch changed

Threads in Local mode share one folder. The banner tells the person that the folder moved to a different branch.

<!-- decisions:features GI-21 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-21** (feature, In, chat only, proof: scenario) "Branch changed" banner (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A Local thread shows "Branch changed from X" when the checkout is on a different branch. "Restore branch" switches back after a warning about uncommitted changes.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadActivityBanners.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatOverlayHosts.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.tsx`
    - `.repos/t3code/apps/web/src/components/ChatView.logic.ts`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/useThreadLifecycle.tsx`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/server/src/ws.ts`
    - `.repos/t3code/apps/server/src/git/sharedCheckoutGuard.ts`
  - Acceptance lines
    - In [git-guards-2.md](git-guards-2.md): GI-21.1
    - In [git-guards-3.md](git-guards-3.md): GI-21.2, GI-21.3, GI-21.4, GI-21.5, GI-21.6, GI-21.7, GI-21.8, GI-21.9, GI-21.10, GI-21.11, GI-21.12, GI-21.13, GI-21.14, GI-21.15, GI-21.16
  - Rows that bear on it
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-18
    - In [git-guards-3.md](git-guards-3.md): LP-269
    - In [diffs-files-3.md](diffs-files-3.md): GC-44
    - In [approvals-questions-9.md](approvals-questions-9.md): LP-266, LP-267
    - In [git-branches-commit-11.md](git-branches-commit-11.md): AS-4801
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Conflicts of a pull request

The button gives the agent the task to resolve the conflicts of a linked pull request.

<!-- decisions:features GI-22 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-22** (feature, In, chat only, proof: scenario) "Resolve" conflicts of a linked pull request with the agent (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A linked pull request with conflicts shows Resolve. The tooltip says the conflicts are resolved in this thread, or the branch is checked out in a new thread.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRows.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestDetail.logic.ts`
    - `.repos/t3code/apps/web/src/components/pullRequest/usePullRequestActions.ts`
  - Acceptance lines
    - In [git-guards-3.md](git-guards-3.md): GI-22.1, GI-22.2, GI-22.3, GI-22.4, GI-22.5, GI-22.6, GI-22.7, GI-22.8, GI-22.9, GI-22.10, GI-22.11, GI-22.12, GI-22.13, GI-22.14
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GC-15
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [git-guards-3.md](git-guards-3.md): GC-71, SP-AP-40
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-72
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A worktree folder that comes back

Cleanup removes a folder and keeps its branch, so a person can continue an old thread.

<!-- decisions:features GI-23 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-23** (feature, In, chat only, proof: scenario) A worktree that cleanup removed comes back (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: After cleanup removed a worktree, the next turn or terminal makes it again from its branch.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/workspace/restoreMissingWorktree.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/ws.ts`
    - `.repos/t3code/apps/server/src/terminal/Manager.ts`
    - `.repos/t3code/apps/web/src/components/chat/WorktreeSetupCard.tsx`
  - Acceptance lines
    - In [git-guards-3.md](git-guards-3.md): GI-23.1, GI-23.2, GI-23.3, GI-23.4, GI-23.5, GI-23.6, GI-23.7, GI-23.8, GI-23.9, GI-23.10
    - In [git-guards-4.md](git-guards-4.md): GI-23.11, GI-23.12, GI-23.13, GI-23.14, GI-23.15, GI-23.16, GI-23.17
  - Rows that bear on it
    - In [git-branches-commit-5.md](git-branches-commit-5.md): GC-16, SP-WT-92
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-12
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-03
    - In [git-guards-4.md](git-guards-4.md): CM-02, HI-56, AS-4802, MA-517, AS-4609
    - In [git-branches-commit-3.md](git-branches-commit-3.md): GC-17, PF-11, SP-PR-157
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GC-06
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-07
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent reads its worktree

The agent looks at its folder and at the branches with the tools that it has.

<!-- decisions:features GI-24 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-24** (feature, In, chat only, proof: scenario) The agent reads its worktree and lists branches (N) · Reason: Change (2026-12-14): The agent does them with `gh` and `git`. They get no Cogwork Tool. Reason: the reason of R2 is that the chat agent must control the app, and `gh` is not the app. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7717884709)
  - In t3code: The agent reads the worktree of its thread (`t3_worktree_status`) and lists branches and checkouts (`t3_worktree_list`).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/worktree/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/WorktreeMcpService.ts`
  - Acceptance lines
    - In [git-guards-4.md](git-guards-4.md): GI-24.1, GI-24.2, GI-24.3
  - Rows that bear on it
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [git-guards-4.md](git-guards-4.md): TO-01, TO-03, GC-23, SP-17
    - In [composer-input-mentions-3.md](composer-input-mentions-3.md): GC-01
    - In [verification-proof-11.md](verification-proof-11.md): AS-2312
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The interval of the Git fetch

The setting is on the page Source control & issues. It keeps the state of the remote branch current.

<!-- decisions:features GI-25 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-25** (feature, In, chat only, proof: scenario) Interval for the background Git fetch (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A setting gives the interval, in seconds, at which t3code refreshes remote branch status. ST-15 has the profile only.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/BackgroundActivitySettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/IntervalSecondsField.tsx`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/packages/shared/src/backgroundActivitySettings.ts`
    - `.repos/t3code/packages/contracts/src/settings.ts`
    - `.repos/t3code/apps/server/src/vcs/VcsAutomaticFetchInterval.ts`
    - `.repos/t3code/apps/server/src/vcs/VcsStatusBroadcaster.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-guards-4.md](git-guards-4.md): GI-25.1, GI-25.2, GI-25.3, GI-25.4, GI-25.5, GI-25.6, GI-25.7, GI-25.8, GI-25.9, GI-25.10, GI-25.11, GI-25.12, GI-25.13, GI-25.14, GI-25.15, GI-25.16, GI-25.17, GI-25.18, GI-25.19, GI-25.20, GI-25.21, GI-25.22, GI-25.23, GI-25.24, GI-25.25, GI-25.26, GI-25.27, GI-25.28, GI-25.29, GI-25.30, GI-25.31
    - In [git-guards-5.md](git-guards-5.md): GI-25.32, GI-25.33, GI-25.34, GI-25.35, GI-25.36, GI-25.37, GI-25.38
  - Rows that bear on it
    - In [diffs-files-6.md](diffs-files-6.md): FS-R1, SP-FR-112, SP-FR-110, SP-FR-117, SP-FR-132, SP-FR-144, SP-FR-116
    - In [diffs-files-3.md](diffs-files-3.md): GC-44, GC-A1
    - In [git-branches-commit-8.md](git-branches-commit-8.md): SP-SC-3
    - In [git-branches-commit-9.md](git-branches-commit-9.md): SP-SC-5, SP-SC-104, SP-SC-11
    - In [git-guards-5.md](git-guards-5.md): SP-SC-6, SP-SC-7, SP-SC-8, SP-SC-9, SP-Q301, SP-SC-1, SP-SC-101, SP-Q300, SP-FR-102, SP-FR-103, LO-38, SP-FR-108, SP-FR-226, SP-FR-104, SP-FR-105, SP-SC-102, SP-FR-113, SP-SC-10, SP-SC-2, SP-FR-115, SET-19, SP-SC-125, SP-FR-134
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [git-guards-6.md](git-guards-6.md): SP-SC-100, SP-SC-77, LO-16, SP-FR-168, SP-SC-98, AS-3211, AS-3210, SP-FR-136, LO-47
    - In [diffs-files-4.md](diffs-files-4.md): SP-SC-119
<!-- prettier-ignore-end -->
<!-- decisions:end -->
