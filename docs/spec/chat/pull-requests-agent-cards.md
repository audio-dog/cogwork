# The agent and a pull request, its status, and its cards

This area holds what a thread shows about its pull request, and what a person and an agent do with the
pull request from the chat. It has five features: a merge and a review by the agent, the start of a
thread on a pull request, the status of the pull request on the thread, the actions and the checks in
the details card, and the cards on links in messages. The connection to GitHub, the link of a pull
request to a thread and the watch are in the other file of the pull requests. The page of a pull request
stays on GitHub.

## The agent merges a pull request or submits a review

The agent completes the work on a pull request with the tools that it has in its shell.

<!-- decisions:features SC-11b -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-11b** (feature, In, chat only, proof: scenario) The agent merges a pull request or submits a review · Reason: Change (2026-12-14): The merge Tool and the review Tool go. An agent merges a pull request and submits a review with `gh`; `gh pr merge --match-head-commit` does the check that the head did not move. They get no Cogwork Tool. Reason: the reason of R2 is that the chat agent must control the app, and `gh` is not the app. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332) [3](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7602704771) [4](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7717884709) [5](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7717885095)
  - In t3code: The agent reads, opens, updates, comments on, and merges pull requests, and reads CI logs, with the sign-in of the person.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/tools.ts`
  - Acceptance lines
    - In [pull-requests-agent-cards-2.md](pull-requests-agent-cards-2.md): SC-11b.1, SC-11b.2, SC-11b.3, SC-11b.4, SC-11b.5, SC-11b.6
  - Rows that bear on it
    - In [mcp-project-skills-8.md](mcp-project-skills-8.md): AM-06, AS-5005
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [git-guards-4.md](git-guards-4.md): TO-01, TO-03, SP-17
    - In [git-guards-3.md](git-guards-3.md): GC-71
    - In [issues-7.md](issues-7.md): TO-04, CD-03
    - In [approvals-questions-12.md](approvals-questions-12.md): SP-18, SP-20
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Start a thread on a pull request

A person starts from the work of a pull request, and not from a new branch. The dialog has no UI
prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features SC-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-12** (feature, In, chat only, proof: scenario) Start a thread on a pull request · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A dialog starts a worktree thread on the branch of a pull request.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/PullRequestThreadDialog.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbarBranchSelector.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatOverlayHosts.tsx`
    - `.repos/t3code/apps/web/src/components/chat/usePullRequestDraftThread.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerSend.ts`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestCheckoutToast.ts`
    - `.repos/t3code/apps/web/src/state/sourceControlActions.ts`
    - `.repos/t3code/packages/client-runtime/src/pullRequestLinkInput.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/git/sharedCheckoutGuard.ts`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.tsx`
  - Acceptance lines
    - In [pull-requests-agent-cards-2.md](pull-requests-agent-cards-2.md): SC-12.1, SC-12.2, SC-12.3, SC-12.4, SC-12.5, SC-12.6, SC-12.7, SC-12.8, SC-12.9, SC-12.10, SC-12.11, SC-12.12, SC-12.13, SC-12.14, SC-12.15, SC-12.16, SC-12.17, SC-12.18, SC-12.19, SC-12.20, SC-12.21, SC-12.22, SC-12.23, SC-12.24, SC-12.25, SC-12.26, SC-12.27, SC-12.28, SC-12.29, SC-12.30, SC-12.31, SC-12.32, SC-12.33
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): SC-12.34, SC-12.35, SC-12.36
  - Rows that bear on it
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-03, GC-05, GC-18
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70, PM-24, MA-905
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-02, GC-11, GC-12, GC-13, AS-5004, PM-28
    - In [git-branches-commit-2.md](git-branches-commit-2.md): GC-06
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GC-10, GC-15
    - In [git-workspace-worktrees-6.md](git-workspace-worktrees-6.md): GC-14
    - In [git-branches-commit-3.md](git-branches-commit-3.md): GC-17, PF-11, PF-14
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-173, SP-PR-174, SP-PR-180
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
    - In [git-guards-3.md](git-guards-3.md): GC-71
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): AS-5002, AS-5003
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Pull request status on the thread

A person sees the state of the pull request in the thread list and in the open thread, with no visit to
GitHub.

<!-- decisions:features SC-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-13** (feature, In, chat only, proof: scenario) Pull request status on the thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The thread row and the details card show the state and the checks of the linked pull request.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRows.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadStatusIndicators.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestIcons.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestPresentation.tsx`
    - `.repos/t3code/apps/web/src/state/pullRequests.ts`
    - `.repos/t3code/apps/web/src/lib/openPullRequestLink.ts`
    - `.repos/t3code/packages/client-runtime/src/threadPullRequests.ts`
    - `.repos/t3code/packages/client-runtime/src/pullRequestChecks.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/PullRequestSyncReactor.ts`
  - Acceptance lines
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): SC-13.1, SC-13.2, SC-13.3, SC-13.4, SC-13.5, SC-13.6, SC-13.7, SC-13.8, SC-13.9, SC-13.10, SC-13.11, SC-13.12, SC-13.13, SC-13.14, SC-13.15, SC-13.16, SC-13.17, SC-13.18, SC-13.19, SC-13.20
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-72, GC-70, PM-24
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [git-guards-3.md](git-guards-3.md): SP-AP-40, GC-71
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): SP-AP-82, AS-5001, RD-1801, RD-1445, RD-1446
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The actions and the checks in the details card

The row of a pull request in the details card is the way to its next step. The buttons and the list of
the checks have no UI prototype, so their lines come from the UI of t3code (CD-04).

<!-- decisions:features SC-18a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-18a** (feature, In, chat only, proof: scenario) Details card: Resolve, Fix, Ready, list of checks (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The row shows one action for the state: **Resolve** (conflicts), **Ready**, **Fix** (failed checks), **Merge** (with confirm). Resolve and Fix put a task in the composer of the thread, or start a thread. A popover lists the checks. An eye icon stops the watch.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRows.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestDetail.logic.ts`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestChecksPopover.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestPresentation.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/usePullRequestActions.ts`
    - `.repos/t3code/apps/web/src/hooks/usePullRequestChecksRefresh.ts`
    - `.repos/t3code/packages/client-runtime/src/pullRequestChecks.ts`
    - `.repos/t3code/apps/server/src/pullRequest/PullRequestService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/PullRequestWatchReactor.ts`
  - Acceptance lines
    - In [pull-requests-agent-cards-3.md](pull-requests-agent-cards-3.md): SC-18a.1, SC-18a.2, SC-18a.3, SC-18a.4, SC-18a.5, SC-18a.6, SC-18a.7, SC-18a.8
    - In [pull-requests-agent-cards-4.md](pull-requests-agent-cards-4.md): SC-18a.9, SC-18a.10, SC-18a.11, SC-18a.12, SC-18a.13, SC-18a.14, SC-18a.15, SC-18a.16, SC-18a.17, SC-18a.18, SC-18a.19, SC-18a.20, SC-18a.21, SC-18a.22, SC-18a.23, SC-18a.24, SC-18a.25, SC-18a.26, SC-18a.27, SC-18a.28, SC-18a.29, SC-18a.30, SC-18a.31, SC-18a.32, SC-18a.33, SC-18a.34, SC-18a.35, SC-18a.36, SC-18a.37, SC-18a.38, SC-18a.39, SC-18a.40
  - Rows that bear on it
    - **SC-18b** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Details card: Merge (N) · Reason: Merge stays on GitHub · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-72, GC-70
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [git-branches-commit-9.md](git-branches-commit-9.md): LP-293
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
    - In [git-branches-commit-8.md](git-branches-commit-8.md): GC-15
    - In [pull-requests-agent-cards-4.md](pull-requests-agent-cards-4.md): GC-73
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-290
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Cards on links in messages

A card tells a person what a link is about before the person opens it. The card has no UI prototype, so
its lines come from the UI of t3code (CD-04).

<!-- decisions:features SC-20 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-20** (feature, In, chat only, proof: scenario) Cards on pull request links and issue links in messages (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A pull request link or an issue link in a message shows a card with its state. A click opens it in the app.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/ChatMarkdown.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestLinkPreview.tsx`
    - `.repos/t3code/apps/web/src/components/issue/IssueLinkPreview.tsx`
    - `.repos/t3code/apps/web/src/components/issue/issuePresentation.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestPresentation.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestIcons.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestDetail.logic.ts`
    - `.repos/t3code/apps/web/src/state/pullRequests.ts`
    - `.repos/t3code/packages/client-runtime/src/changeRequestLinks.ts`
    - `.repos/t3code/packages/client-runtime/src/issueLinks.ts`
    - `.repos/t3code/packages/shared/src/pullRequestAnchor.ts`
    - `.repos/t3code/apps/server/src/pullRequest/PullRequestService.ts`
    - `.repos/t3code/apps/server/src/issue/IssueService.ts`
  - Acceptance lines
    - In [pull-requests-agent-cards-5.md](pull-requests-agent-cards-5.md): SC-20.1, SC-20.2, SC-20.3, SC-20.4, SC-20.5, SC-20.6, SC-20.7, SC-20.8, SC-20.9, SC-20.10, SC-20.11, SC-20.12, SC-20.13, SC-20.14, SC-20.15, SC-20.16, SC-20.17, SC-20.18, SC-20.19, SC-20.20, SC-20.21, SC-20.22, SC-20.23, SC-20.24, SC-20.25, SC-20.26
  - Rows that bear on it
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [pull-requests-agent-cards-5.md](pull-requests-agent-cards-5.md): LP-250, LP-254
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70, GC-72
    - In [issues-2.md](issues-2.md): PM-22
    - In [composer-commands-drafts-5.md](composer-commands-drafts-5.md): MA-614
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this build

These features of the subject have a different answer than In.

<!-- decisions:out-of-scope SC-14, SC-15, SC-16, SC-17, SC-18b, SC-19, SC-21, SC-22 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-14** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Open pull request links in the app · Reason: Review in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A setting opens pull request and commit links in t3code, not in the external browser.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/diffs.md`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.logic.ts`
- **SC-15** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Remove agent credits on merge · Reason: Merge in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A setting removes agent co-author trailers from GitHub merge commits.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
- **SC-16** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Pull request sharing across machines · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: One machine reads or acts on pull requests through a second machine that has the sign-in.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/settings/PullRequestRoutingSettings.tsx`
- **SC-17** (feature, Later, chat only, proof: none, the answer is Later) Sign in with a GitHub app (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A button starts a device-code sign-in (**Copy code & open GitHub**). The person installs the app on an organization and signs out. The text promises a higher API rate limit than a token.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SourceControlAppSignInSettings.tsx`
    - `.repos/t3code/packages/source-control-github/src/server/GitHubAppSignIn.ts`
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70
- **SC-18b** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Details card: Merge (N) · Reason: Merge stays on GitHub · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The row shows one action for the state: **Resolve** (conflicts), **Ready**, **Fix** (failed checks), **Merge** (with confirm). Resolve and Fix put a task in the composer of the thread, or start a thread. A popover lists the checks. An eye icon stops the watch.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsPrRow.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestDetail.logic.ts`
- **SC-19** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Give a pull request to an agent from the pull request page (N) · Reason: Needs the page · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: On the pull request: **Ask a question**, **Explain this PR**, fix the findings, **Resolve conflicts**. On a comment: **Fix in a thread**, **Add to chat**. On diff lines: **Add to agent**. On a guide stop: **Ask agent**. Each opens a thread with the context, or fills the composer.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestActionsMenu.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestReviewAnnotation.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestCodeTab.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestDetail.logic.ts`
- **SC-21** (feature, Later, chat only, proof: none, the answer is Later) Link a review on a host with no integration (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The agent links a custom HTTP(S) review URL with a repository path and a number. The link is saved. No status shows.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/server/src/pullRequest/pullRequestTarget.ts`
- **SC-22** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Default merge method (N) · Reason: Merge in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A setting gives the default (merge, squash, rebase, fast-forward) for an environment, with a project override.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ProjectDefaultsSettings.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
