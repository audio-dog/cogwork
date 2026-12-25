# Pull requests: GitHub as the host, a pull request from a thread, links and watches

This area is about how a thread and a pull request go together. A person connects GitHub on the page
"Source control & issues" of Settings, and opens a pull request from a thread. A thread holds links to
its pull requests. The agent of a thread can watch a pull request and continue its work when the pull
request changes. An agent uses GitHub with the sign-in of the person.

The status of a linked pull request, its cards and the start of a thread on a pull request are in the
area of the pull request cards. The buttons of the Git actions and the commit dialog are in the areas
of Git.

## GitHub as the source control host

A person gives Cogwork the access to GitHub, and selects the account for each GitHub host.

<!-- decisions:features SC-01a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-01a** (feature, In, chat only, proof: scenario) GitHub as the source control host · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Settings connect GitHub, GitLab, Forgejo, Gitea, Bitbucket, Azure DevOps, GitCafe, Cursor Origin, and TanStack Source (beta), through a host CLI login or a token. Rescan finds logins.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlTokenSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlAccountSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlAccountSettings.logic.ts`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/packages/client-runtime/src/operations/projects.ts`
    - `.repos/t3code/apps/server/src/sourceControl/SourceControlDiscovery.ts`
    - `.repos/t3code/packages/source-control-core/src/server/discovery.ts`
    - `.repos/t3code/packages/source-control-github/src/shared/definition.ts`
    - `.repos/t3code/packages/source-control-github/src/server/GitHubSourceControlProvider.ts`
    - `.repos/t3code/packages/source-control-github/src/server/gitHubAuthStatus.ts`
    - `.repos/t3code/packages/source-control-github/src/server/GitHubCredentials.ts`
    - `.repos/t3code/apps/web/src/components/settings/settingsSearch.ts`
    - `.repos/t3code/packages/source-control-core/src/shared/definition.ts`
    - `.repos/t3code/apps/server/src/sourceControl/sourceControlHostSecrets.ts`
    - `.repos/t3code/packages/client-runtime/src/sourceControlClients.ts`
  - Acceptance lines
    - In [pull-requests-link-2.md](pull-requests-link-2.md): SC-01a.1, SC-01a.2, SC-01a.3, SC-01a.4, SC-01a.5, SC-01a.6, SC-01a.7, SC-01a.8, SC-01a.9, SC-01a.10, SC-01a.11, SC-01a.12, SC-01a.13, SC-01a.14, SC-01a.15, SC-01a.16, SC-01a.17, SC-01a.18, SC-01a.19, SC-01a.20, SC-01a.21, SC-01a.22, SC-01a.23, SC-01a.24, SC-01a.25, SC-01a.26, SC-01a.27, SC-01a.28, SC-01a.29, SC-01a.30, SC-01a.31, SC-01a.32, SC-01a.33, SC-01a.34, SC-01a.35, SC-01a.36, SC-01a.37, SC-01a.38, SC-01a.39, SC-01a.40, SC-01a.41, SC-01a.42, SC-01a.43, SC-01a.44, SC-01a.45, SC-01a.46, SC-01a.47, SC-01a.48, SC-01a.49, SC-01a.50, SC-01a.51, SC-01a.52, SC-01a.53, SC-01a.54, SC-01a.55, SC-01a.56, SC-01a.57, SC-01a.58, SC-01a.59, SC-01a.60, SC-01a.61, SC-01a.62, SC-01a.63, SC-01a.64, SC-01a.65, SC-01a.66, SC-01a.67, SC-01a.69, SC-01a.70
    - In [pull-requests-link-3.md](pull-requests-link-3.md): SC-01a.71, SC-01a.72, SC-01a.73, SC-01a.74, SC-01a.75, SC-01a.76, SC-01a.77, SC-01a.78, SC-01a.79, SC-01a.80, SC-01a.81, SC-01a.82, SC-01a.83, SC-01a.84, SC-01a.85, SC-01a.86, SC-01a.87, SC-01a.88, SC-01a.89, SC-01a.90, SC-01a.91, SC-01a.92, SC-01a.93, SC-01a.94
  - Rows that bear on it
    - In [projects-add-4.md](projects-add-4.md): FS-A3, SP-SC-22, SP-SC-86, SP-Q302
    - In [issues-2.md](issues-2.md): FS-A6, PM-A1
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70, PM-24
    - In [pull-requests-link-3.md](pull-requests-link-3.md): SP-SC-17, SP-SC-18, SP-SC-19, SP-SC-20, SP-SC-21, SP-SC-23, SP-SC-24, SP-SC-26, SP-SC-27, SP-SC-28, SP-SC-29, SP-SC-30, SP-SC-31
    - In [pull-requests-link-4.md](pull-requests-link-4.md): SP-SC-32, SP-SC-33, SP-SC-34, SP-SC-35, SP-SC-36, SP-SC-37, SP-SC-38, SP-SC-39, SP-SC-42, SP-SC-25, SP-SC-40, SP-SC-41, SP-SC-82, SP-SC-83, SP-SC-84, SP-SC-85, SP-SC-87, SP-SC-109, SP-SC-113, SP-SC-116, SP-SC-117, SP-SC-118, SP-SC-129, AS-4902, AS-4903, SP-Q303, RD-1704, RD-1705
    - In [git-guards-4.md](git-guards-4.md): SP-17
    - In [issues-4.md](issues-4.md): DA-07, SP-SC-123, SP-SC-126, LO-37
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D12
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): SP-SC-13, SP-SC-78, SP-SC-79, SP-SC-80, SP-SC-106, SP-SC-107, AS-4607, LO-41
    - In [issues-5.md](issues-5.md): SP-SC-99, SP-SC-105, SP-SC-108, RD-2116, RD-104, RD-505, RD-543, RD-548, RD-549, RD-1427
    - In [git-guards-6.md](git-guards-6.md): SP-SC-100
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): AS-4901
    - In [issues-6.md](issues-6.md): AS-4904
    - In [deletion-desktop.md](deletion-desktop.md): AS-7402, MA-328, MA-305
    - In [diffs-files-13.md](diffs-files-13.md): MA-907
    - In [process-rules-2.md](process-rules-2.md): CS-12
    - In [projects-add-3.md](projects-add-3.md): RD-304
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): RD-332
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): RD-409
    - In [pull-requests-link-5.md](pull-requests-link-5.md): RD-1706, RD-1707, RD-1711, RD-1713, RD-1725, RD-1757
    - In [verification-proof-12.md](verification-proof-12.md): AS-2335
    - In [verification-proof-13.md](verification-proof-13.md): AS-2349
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A pull request from a thread

A person opens a pull request for the work of a thread, and selects how a Harness writes its text.

<!-- decisions:features SC-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-02** (feature, In, chat only, proof: scenario) Open a pull request from a thread (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Git actions commit, push, and open the pull request. A model writes the title and the description. Settings give the writing style.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlWritingSettings.tsx`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/gitActions.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/git/linkCreatedPullRequest.ts`
    - `.repos/t3code/apps/server/src/textGeneration/TextGeneration.ts`
    - `.repos/t3code/apps/server/src/textGeneration/TextGenerationPresets.ts`
    - `.repos/t3code/packages/provider-core/src/server/textGenerationPrompts.ts`
    - `.repos/t3code/packages/source-control-github/src/server/gitHubChangeRequestTemplate.ts`
    - `.repos/t3code/packages/source-control-github/src/server/GitHubSourceControlProvider.ts`
  - Acceptance lines
    - In [pull-requests-link-5.md](pull-requests-link-5.md): SC-02.1, SC-02.2, SC-02.3, SC-02.4, SC-02.5, SC-02.6, SC-02.7, SC-02.8, SC-02.10, SC-02.11, SC-02.12, SC-02.13, SC-02.14, SC-02.15, SC-02.16, SC-02.17, SC-02.18, SC-02.19, SC-02.20, SC-02.21, SC-02.22, SC-02.23, SC-02.24, SC-02.25, SC-02.26, SC-02.27, SC-02.28, SC-02.29, SC-02.30, SC-02.31, SC-02.32, SC-02.33, SC-02.34, SC-02.35, SC-02.36, SC-02.37, SC-02.38, SC-02.39, SC-02.40, SC-02.41, SC-02.42, SC-02.43, SC-02.44, SC-02.45, SC-02.46, SC-02.47, SC-02.48, SC-02.49, SC-02.50, SC-02.51, SC-02.52, SC-02.53
    - In [pull-requests-link-6.md](pull-requests-link-6.md): SC-02.54, SC-02.55, SC-02.56, SC-02.57, SC-02.58, SC-02.59, SC-02.60, SC-02.61, SC-02.62, SC-02.63, SC-02.64, SC-02.65, SC-02.66, SC-02.67
  - Rows that bear on it
    - In [diffs-files-6.md](diffs-files-6.md): FS-R1, SP-FR-132, SP-FR-144
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-SC-61, SP-SC-62, SP-SC-63, SP-SC-67, SP-SC-70, SP-SC-72, SP-SC-94, SP-SC-97
    - In [pull-requests-link-6.md](pull-requests-link-6.md): SP-SC-64, SP-SC-65, SP-SC-66, SP-SC-71, SP-SC-68, SP-SC-75, SP-SC-112, SP-Q306
    - In [git-branches-commit-12.md](git-branches-commit-12.md): GC-61, GC-62, SP-SC-120
    - In [git-guards-3.md](git-guards-3.md): GC-71
    - In [approvals-questions-12.md](approvals-questions-12.md): GC-63
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): PM-24, MA-905, AS-4605
    - In [models-list-meter-9.md](models-list-meter-9.md): MA-718, MA-733, SP-SC-69, SP-SC-95, SP-SC-122, AS-4905
    - In [git-guards-6.md](git-guards-6.md): SP-SC-100
    - In [git-branches-commit-9.md](git-branches-commit-9.md): SP-SC-115
    - In [issues-4.md](issues-4.md): SP-SC-123
    - In [git-guards-5.md](git-guards-5.md): SP-SC-125
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [issues-6.md](issues-6.md): AS-4904
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): AS-4906
    - In [git-guards-2.md](git-guards-2.md): AS-4803, AS-4804
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [issues-5.md](issues-5.md): RD-2116
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Links from a thread to a pull request

A person sees in a thread the pull requests that belong to it, and corrects the list by hand.

<!-- decisions:features SC-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-09** (feature, In, chat only, proof: scenario) Link a pull request to a thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The server links an open pull request that matches the branch of the thread. The person links or unlinks by hand. A Linked items panel lists them.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/ThreadPullRequestsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/LinkPullRequestDialog.tsx`
    - `.repos/t3code/packages/client-runtime/src/pullRequestLinkInput.ts`
    - `.repos/t3code/apps/web/src/hooks/usePullRequestLinking.ts`
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/chat/externalLinkContextMenu.ts`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadPullRequestService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/PullRequestSyncReactor.ts`
    - `.repos/t3code/apps/server/src/git/linkCreatedPullRequest.ts`
    - `.repos/t3code/packages/shared/src/threadPullRequests.ts`
    - `.repos/t3code/packages/provider-core/src/server/runtimeInstructions.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/handlers.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
  - Acceptance lines
    - In [pull-requests-link-6.md](pull-requests-link-6.md): SC-09.1, SC-09.2, SC-09.3, SC-09.4, SC-09.5, SC-09.6, SC-09.7, SC-09.8, SC-09.9, SC-09.10, SC-09.11, SC-09.12, SC-09.13, SC-09.14, SC-09.15, SC-09.16, SC-09.17, SC-09.18, SC-09.19
    - In [pull-requests-link-7.md](pull-requests-link-7.md): SC-09.20, SC-09.21, SC-09.22, SC-09.23, SC-09.24, SC-09.25, SC-09.26, SC-09.27, SC-09.28, SC-09.29, SC-09.30, SC-09.31, SC-09.32, SC-09.33, SC-09.34, SC-09.35, SC-09.36, SC-09.38, SC-09.39, SC-09.40, SC-09.41
  - Rows that bear on it
    - In [issues-6.md](issues-6.md): CM-07, TO-30, LP-152, AS-4907
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
    - In [git-guards-3.md](git-guards-3.md): GC-71
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-72, PM-24, MA-905, AS-4605
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [diffs-files-3.md](diffs-files-3.md): MA-616
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620, AS-4910
    - In [diffs-files-10.md](diffs-files-10.md): LP-148
    - In [pull-requests-agent-cards-5.md](pull-requests-agent-cards-5.md): LP-250
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-33
    - In [search-activity-2.md](search-activity-2.md): SS-43
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A watch on a pull request

A person does not have to look at the checks and the comments of a pull request: the agent gets them.

<!-- decisions:features SC-10 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-10** (feature, In, chat only, proof: scenario) Watch a pull request and wake the agent · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person asks the agent to watch a pull request. The server polls each 2 minutes and wakes the agent on a failed check, a new review, a conflict, or a merge.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/ThreadPullRequestsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRows.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRow.tsx`
    - `.repos/t3code/packages/client-runtime/src/threadPullRequestCompatibility.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/PullRequestWatchReactor.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/pullRequestWatch.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/pullRequest/PullRequestWatchService.ts`
    - `.repos/t3code/packages/provider-core/src/server/runtimeInstructions.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/handlers.ts`
  - Acceptance lines
    - In [pull-requests-link-7.md](pull-requests-link-7.md): SC-10.1, SC-10.2, SC-10.3, SC-10.4, SC-10.5, SC-10.6, SC-10.7, SC-10.8, SC-10.9, SC-10.10, SC-10.11, SC-10.12, SC-10.13, SC-10.14, SC-10.15, SC-10.16, SC-10.17, SC-10.18
    - In [pull-requests-link-8.md](pull-requests-link-8.md): SC-10.19, SC-10.20, SC-10.21, SC-10.22, SC-10.23, SC-10.24, SC-10.25, SC-10.26, SC-10.27, SC-10.28, SC-10.29, SC-10.30, SC-10.31, SC-10.32, SC-10.33, SC-10.34, SC-10.35, SC-10.36, SC-10.37
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-72
    - In [pull-requests-agent-cards-4.md](pull-requests-agent-cards-4.md): GC-73
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [plan-mode-4.md](plan-mode-4.md): HI-63
    - In [pull-requests-link-8.md](pull-requests-link-8.md): HI-26, AS-226, AS-4908, AS-4909
    - In [projects-settings-11.md](projects-settings-11.md): HA-26
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [issues-6.md](issues-6.md): TO-30, AS-4907
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [pull-requests-link-10.md](pull-requests-link-10.md)
