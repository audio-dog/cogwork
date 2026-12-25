# Issues: GitHub Issues, Linear, and Work items in a thread

This area is about the issues that Cogwork reads from an Issue tracker. A Project gets its Work items
from GitHub Issues or from Linear, and the person connects Linear in Settings. A person or the agent
links a Work item to a thread, so that the thread shows it. The agent reads what Cogwork knows about a
Work item with a Cogwork Tool.

The tab that shows the linked items, the cards on issue links, and the Triggers that start a Run for an
issue are with the features that own them, in other files. The agent writes to a tracker with a general
tool, and Cogwork has no page for an issue.

## GitHub Issues

This part is for a Project whose issues are on GitHub.

<!-- decisions:features IS-03a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **IS-03a** (feature, In, chat only, proof: scenario) GitHub Issues · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: GitHub, GitLab, Azure DevOps, and Forgejo issues.
  - Files of t3code to read before the build
    - `.repos/t3code/packages/source-control-github/src/server/GitHubIssueTracker.ts`
    - `.repos/t3code/packages/source-control-github/src/server/gitHubIssueJson.ts`
    - `.repos/t3code/packages/source-control-github/src/server/issues.graphql`
    - `.repos/t3code/packages/source-control-core/src/server/IssueTracker.ts`
    - `.repos/t3code/apps/server/src/issue/IssueService.ts`
    - `.repos/t3code/apps/server/src/issue/IssueTrackerRegistry.ts`
    - `.repos/t3code/packages/contracts/src/issue.ts`
  - Acceptance lines
    - In [issues-2.md](issues-2.md): IS-03a.1, IS-03a.2, IS-03a.3, IS-03a.4, IS-03a.5, IS-03a.6, IS-03a.7, IS-03a.8, IS-03a.9, IS-03a.10, IS-03a.11
  - Rows that bear on it
    - In [issues-2.md](issues-2.md): PM-22, PM-23, FS-A6, PM-A1, SP-Q305, PM-26, PM-25, PM-38, AS-5101, AS-5111, RD-1442, RD-1443, RD-1703, RD-1708, RD-508, AS-7503
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70
    - In [deletion-packages.md](deletion-packages.md): RD-312, RD-323
    - In [process-rules-2.md](process-rules-2.md): CS-12
    - In [diffs-files-4.md](diffs-files-4.md): PM-20
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Linear

A person connects Linear with a key and gives each Project its Linear teams.

<!-- decisions:features IS-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **IS-04** (feature, In, chat only, proof: scenario) Linear · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person connects an API key and binds teams to a project. More than one account is possible.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/IssueTrackerSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SecretInput.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/issueTrackers.ts`
    - `.repos/t3code/apps/server/src/issue/IssueTrackerConnections.ts`
    - `.repos/t3code/apps/server/src/issue/IssueTrackerHostLive.ts`
    - `.repos/t3code/apps/server/src/issue/IssueService.ts`
    - `.repos/t3code/apps/server/src/persistence/IssueTrackerBindings.ts`
    - `.repos/t3code/packages/issue-tracker-linear/src/server/LinearApi.graphql`
    - `.repos/t3code/packages/issue-tracker-linear/src/server/LinearApi.ts`
    - `.repos/t3code/packages/issue-tracker-linear/src/server/LinearIssueTracker.ts`
    - `.repos/t3code/packages/issue-tracker-linear/src/shared/issueUrl.ts`
  - Acceptance lines
    - In [issues-2.md](issues-2.md): IS-04.1, IS-04.2, IS-04.3, IS-04.4, IS-04.5, IS-04.6, IS-04.7, IS-04.8, IS-04.9, IS-04.10, IS-04.11, IS-04.12, IS-04.13, IS-04.14, IS-04.15, IS-04.16
    - In [issues-3.md](issues-3.md): IS-04.17, IS-04.18, IS-04.19, IS-04.20, IS-04.21, IS-04.22, IS-04.23, IS-04.24, IS-04.25, IS-04.26, IS-04.27, IS-04.28, IS-04.29, IS-04.30, IS-04.31, IS-04.32, IS-04.33, IS-04.34, IS-04.35, IS-04.36, IS-04.37, IS-04.38, IS-04.39, IS-04.40, IS-04.41, IS-04.42, IS-04.43, IS-04.44, IS-04.45, IS-04.46, IS-04.47, IS-04.48, IS-04.49, IS-04.50, IS-04.51, IS-04.52, IS-04.53, IS-04.54, IS-04.55
  - Rows that bear on it
    - In [issues-2.md](issues-2.md): PM-22, PM-23, FS-A6, PM-26, SP-Q305, AS-5101, AS-5111, RD-1442, RD-1443
    - In [issues-3.md](issues-3.md): TO-02, WI-01, SP-SC-43, SP-SC-44, SP-SC-45, SP-SC-46, SP-SC-47, SP-SC-48
    - In [issues-4.md](issues-4.md): SP-SC-49, SP-SC-50, SP-SC-51, SP-SC-52, SP-SC-53, SP-SC-54, SP-SC-55, SP-SC-56, SP-SC-57, SP-SC-58, SP-SC-59, SP-SC-60, WI-02, PM-35, SP-SC-88, SP-SC-89, SP-SC-90, SP-SC-91, SP-SC-92, SP-SC-93, SP-SC-114, SP-SC-123, SP-SC-124, SP-SC-126, SP-Q304, SP-D5, LO-37, DA-07, SP-FR-253
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): SP-SC-106
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D12
    - In [process-rules-3.md](process-rules-3.md): DL-09
    - In [verification-proof-3.md](verification-proof-3.md): AS-2317
    - In [issues-5.md](issues-5.md): AS-5102, AS-5103, AS-5104, AS-5105, AS-5106, AS-5107, RD-118, RD-510, RD-731, RD-1427, RD-1727, RD-1728, RD-1729, RD-1730, RD-1731, RD-1732, RD-1733, RD-1734, RD-1735, RD-1736, RD-1737, RD-1738, RD-1739, RD-1740, RD-1817, RD-1835, RD-2116, RD-622, RD-810, RD-104, RD-505, RD-543, RD-548, RD-549, RD-1502, RD-1410, RD-1426, SP-SC-108, SP-SC-99, SP-SC-105
    - In [process-rules-2.md](process-rules-2.md): CS-12
    - In [deletion-desktop.md](deletion-desktop.md): MA-328, AS-7402, MA-305
    - In [git-guards-6.md](git-guards-6.md): SP-SC-100
    - In [issues-6.md](issues-6.md): AS-4904
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Link a Work item to a thread

A link shows, beside the thread, the issue that the thread is about.

<!-- decisions:features IS-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **IS-06** (feature, In, chat only, proof: scenario) Link a Work item to a thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: "Link to this thread" on an issue, or the agent calls `link_issue`. Linked items lists it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/issue/IssueThreadLinks.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsIssueRows.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/ThreadPullRequestsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/LinkPullRequestDialog.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadIssueService.ts`
    - `.repos/t3code/apps/server/src/issue/linkedThreads.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/issues/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/issues/tools.ts`
    - `.repos/t3code/packages/client-runtime/src/issueLinks.ts`
    - `.repos/t3code/packages/client-runtime/src/pullRequestLinkInput.ts`
  - Acceptance lines
    - In [issues-6.md](issues-6.md): IS-06.1, IS-06.2, IS-06.3, IS-06.4, IS-06.5, IS-06.6, IS-06.7, IS-06.8, IS-06.9, IS-06.10, IS-06.11, IS-06.12, IS-06.13, IS-06.14, IS-06.15, IS-06.16, IS-06.17, IS-06.18, IS-06.19, IS-06.20, IS-06.21
  - Rows that bear on it
    - In [issues-6.md](issues-6.md): CM-07, CM-43, LP-152, TO-22, TO-23, TO-30, TO-A8, AS-5108, AS-5110, AS-4907, AS-6502
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [process-rules-2.md](process-rules-2.md): CS-14
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): TO-10
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [search-activity-2.md](search-activity-2.md): SS-43
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Work item Tools for the agent

The agent finds out who works on an item and why an item waits, and it can start an item over.

<!-- decisions:features IS-07 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **IS-07** (feature, In, chat only, proof: scenario) Work item Tools for the agent (T) · Reason: Change (2026-12-14): **IS-07** stays In. The Tool `work-items` reads Work items as Cogwork knows them. The agent writes to the tracker with `gh` or with the MCP server of the tracker. Change (2026-12-16): The `work-items` Tool gets one action that writes: **Start over**, for a thread in Full access outside plan mode (DL-06). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7717884709) [3](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7786209624)
  - In t3code: The agent lists, reads, creates, and comments on issues, and sets their state.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/issues/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/issues/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/threadAccess.ts`
    - `.repos/t3code/apps/server/src/issue/IssueService.ts`
  - Acceptance lines
    - In [issues-6.md](issues-6.md): IS-07.1, IS-07.2, IS-07.3, IS-07.4, IS-07.5
    - In [issues-7.md](issues-7.md): IS-07.6, IS-07.7, IS-07.8, IS-07.9, IS-07.10, IS-07.11, IS-07.12, IS-07.13, IS-07.14, IS-07.15, IS-07.16, IS-07.17, IS-07.18, IS-07.19, IS-07.20, IS-07.21, IS-07.22, IS-07.23, IS-07.24, IS-07.25, IS-07.26, IS-07.27, IS-07.28, IS-07.29, IS-07.30, IS-07.31, IS-07.32, IS-07.33
  - Rows that bear on it
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [git-guards-4.md](git-guards-4.md): TO-01, TO-03, MA-517
    - In [issues-3.md](issues-3.md): TO-02, WI-01
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [git-workspace-worktrees-13.md](git-workspace-worktrees-13.md): GC-32
    - In [issues-7.md](issues-7.md): NW-08, NW-01, NW-21, NW-22, NW-23, WM-55, WR-A1, MA-516, MA-524, GC-74, TO-04, CD-03, WI-03, WI-08, WI-12, TO-70, MA-1130, MA-1131, RD-531
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): NW-04
    - In [issues-6.md](issues-6.md): CM-07, CM-43, TO-22, TO-23, TO-30
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): CM-42
    - In [process-rules-2.md](process-rules-2.md): CS-14, CS-19
    - In [issues-2.md](issues-2.md): PM-25, PM-26, AS-5111
    - In [process-rules-3.md](process-rules-3.md): DL-06
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [approvals-questions-5.md](approvals-questions-5.md): AM-04, MA-Q3, EN-17
    - In [approvals-questions-12.md](approvals-questions-12.md): TO-40
    - In [issues-4.md](issues-4.md): WI-02
    - In [issues-8.md](issues-8.md): RD-1258, AS-5112, AS-5113, AS-5114, NW-50, RD-1639, AS-7010, AS-7119, WM-43, MA-1132, AS-6504
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows that no feature needs

Two rows of the grill on relations were replaced later. One row asks for a ticket about the Workflows
that the maintainer has today.

<!-- decisions:rows WI-06, WI-09, WI-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **WI-06** (decision, AFK, proof: none, replaced by SP-14 and AM-01) `read-only` goes, with no fifth mode. **The filter of the Tool gate and its six tool lists go.** An MCP server that is on gives all its tools. The person sets a limit: the server off (app or Project), a permission rule of the Harness, the token at the vendor, or an instruction. Cogwork has no filter and no exception list in code. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1649#issuecomment-7498496792) [2](https://github.com/audio-dog/cogwork/issues/1689#issuecomment-7599474574) [3](https://github.com/audio-dog/cogwork/issues/1524#issuecomment-7602635332)
- **WI-09** (decision, AFK, proof: none, replaced by TO-04) Replaced by TO-04. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1649#issuecomment-7498496792) [2](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7717873928) [3](https://github.com/audio-dog/cogwork/issues/1649#issuecomment-7717885484)
- **WI-11** (decision, AFK, proof: none, direction for the build) Add a `ready-for-human` ticket to move the custom Workflows in the Control store, because their instructions are inline. It covers the relation rules (blocking, related, and duplicate only; no sub-issue rules in the maintainer's instructions), the Tool grants, the fallback Connection for Triage, the removal of `remaining-work`, and the removal of the _Issue is not blocked_ filter from the "Triage Colony" Trigger. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1649#issuecomment-7498496792)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this version

These features have a different answer than In.

<!-- decisions:out-of-scope IS-01, IS-02, IS-03b, IS-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **IS-01** (feature, Later, chat only, proof: none, the answer is Later) Issues page · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A page lists issues from all connected trackers, with filters, search, and saved views.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/issue/IssuesPage.tsx`
- **IS-02** (feature, Later, chat only, proof: none, the answer is Later) Issue detail · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person reads an issue, comments, edits it, and moves it to a new state.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/issue/IssueDetailPanel.tsx`
- **IS-03b** (feature, Later, chat only, proof: none, the answer is Later) Issues on the other hosts · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: GitHub, GitLab, Azure DevOps, and Forgejo issues.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/packages/contracts/src/issue.ts`
  - Rows that bear on it
    - In [issues-2.md](issues-2.md): PM-22
- **IS-05** (feature, Later, chat only, proof: none, the answer is Later) Jira Cloud · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person connects a site, an email, and an API token, then binds Jira projects.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/packages/issue-tracker-jira/package.json`
    - `.repos/t3code/packages/issue-tracker-jira/src/server/JiraApi.ts`
    - `.repos/t3code/packages/issue-tracker-jira/src/server/JiraIssueTracker.ts`
    - `.repos/t3code/packages/issue-tracker-jira/src/server/adf.ts`
    - `.repos/t3code/packages/issue-tracker-jira/src/server/driver.ts`
    - `.repos/t3code/packages/issue-tracker-jira/tsconfig.json`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
