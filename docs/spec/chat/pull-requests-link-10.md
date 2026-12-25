# Pull requests link: the next sections of the area (part 10)

This file continues [pull-requests-link.md](pull-requests-link.md). It holds the next sections of that
file.

## The agent and a pull request

The agent does the usual work on a pull request with the tools that the person also has.

<!-- decisions:features SC-11a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-11a** (feature, In, chat only, proof: scenario) The agent reads, opens, updates pull requests; replies; reads CI logs; runs checks again · Reason: Change (2026-12-14): The agent does them with `gh` and `git`. They get no Cogwork Tool. Reason: the reason of R2 is that the chat agent must control the app, and `gh` is not the app. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7717884709)
  - In t3code: The agent reads, opens, updates, comments on, and merges pull requests, and reads CI logs, with the sign-in of the person.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/packages/provider-core/src/server/runtimeInstructions.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/pullRequests/tools.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/pullRequest/PullRequestService.ts`
  - Acceptance lines
    - In [pull-requests-link-8.md](pull-requests-link-8.md): SC-11a.1, SC-11a.2, SC-11a.3, SC-11a.4, SC-11a.5, SC-11a.6, SC-11a.7, SC-11a.8, SC-11a.9, SC-11a.10, SC-11a.11, SC-11a.12
  - Rows that bear on it
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [git-guards-4.md](git-guards-4.md): TO-01, TO-03, SP-17
    - In [pull-requests-link-8.md](pull-requests-link-8.md): NW-52, TO-05, TO-32, WM-38, SP-19, GC-25, AS-7024
    - In [issues-3.md](issues-3.md): TO-02
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [approvals-questions-12.md](approvals-questions-12.md): SP-18, SP-20, GC-63, MA-1009, MA-1001
    - In [approvals-questions-4.md](approvals-questions-4.md): MA-1006
    - In [verification-proof-6.md](verification-proof-6.md): MA-807
    - In [mcp-project-skills-6.md](mcp-project-skills-6.md): MA-1024
    - In [issues-8.md](issues-8.md): AS-6504
    - In [git-guards-3.md](git-guards-3.md): GC-71
    - In [issues-7.md](issues-7.md): TO-04
    - In [pull-requests-link-9.md](pull-requests-link-9.md): TO-A7, MA-1010, MA-1011, MA-1012, MA-1032, MA-306, RD-1224, RD-1248, RD-1249, RD-1250, RD-1251, RD-1252, RD-1253, RD-1254, RD-1256, RD-1257, RD-1444, RD-1512, RD-1515, RD-1640, RD-1712, RD-1720, RD-1827, RD-2024, MD-08
    - In [process-rules-3.md](process-rules-3.md): DL-11, DL-12
    - In [projects-add-3.md](projects-add-3.md): RD-1758
    - In [verification-proof-13.md](verification-proof-13.md): AS-2350
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this version

These features belong to the other hosts, or to the review of a pull request in the app.

<!-- decisions:out-of-scope SC-01b, SC-03, SC-04, SC-05, SC-06, SC-07, SC-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SC-01b** (feature, Later, chat only, proof: none, the answer is Later) The other hosts · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Settings connect GitHub, GitLab, Forgejo, Gitea, Bitbucket, Azure DevOps, GitCafe, Cursor Origin, and TanStack Source (beta), through a host CLI login or a token. Rescan finds logins.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlSettings.tsx`
  - Rows that bear on it
    - In [projects-add-4.md](projects-add-4.md): FS-A3
- **SC-03** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Pull requests page · Reason: Review in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A page lists pull requests with filters, sort, and saved views. `Shift`-drag closes many (GitHub).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestsPage.tsx`
- **SC-04** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Pull request detail and review · Reason: Review in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Summary, timeline, code, checks, and commits. The person comments on lines, submits a review, requests reviewers, sets labels, and edits the title.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx`
- **SC-05** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Merge, auto-merge, revert pull request · Reason: Merge in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Merge, auto-merge, open a revert pull request, approve fork workflows.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestDetailActions.tsx`
- **SC-06** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Mark files viewed · Reason: Review in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person checks off files in the code tab.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/filesViewedStore.ts`
- **SC-07** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Review guides · Reason: Review in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: An agent reads the pull request in a read-only checkout and writes an ordered tour of the change.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestGuideTab.tsx`
- **SC-08** (feature, Out (map), chat only, proof: none, the answer is Out (map)) GitHub stacks on the pull requests page · Reason: Review in the app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The page shows the layers of a stack. Merge stack merges a pull request and the layers below. Rebase stack updates the remote branches.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/pullRequest/PullRequestStackMenu.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The check of the rework after its first use

These rows are about a measurement on the finished build. No feature builds them.

<!-- decisions:rows NW-64, NW-A6, MA-1105, MD-03, MD-10, AS-4911 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **NW-64** (decision, AFK, proof: none, a check after 14 days of use, not a build) The check of the rework as a whole: after 14 days of use of the rework build, an agent runs the queries of [the research](https://github.com/audio-dog/cogwork/issues/1680) again. The target is 0 items with a true condition, no Run, and no entry for the person. · Reason: The judge must not be the design itself. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1681#issuecomment-7744302926)
- **NW-A6** (inference, AFK, proof: none, a check after 14 days of use, not a build) NW-64: 14 days, and the target of 0. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1681#issuecomment-7744302926)
- **MA-1105** (finding, AFK, proof: none, the baseline of a check after the build (NW-64)) The baseline and the method for the check of NW-64. The Control store of 37 days (2026-11-04 to 2026-12-11) had 803 Work items, 1,005 Runs and 543 Parks: 424 Parks in one event of 26 minutes (`PlanRejected`, 2026-11-17), and 119 others, 80 of them in the last 14 days. A person handed an item back 83 times. How each number was made is in `docs/research/work-items-that-waited-with-no-run-method.md` on the branch `research/work-items-that-waited`, which is not merged. The method opens a copy of the store, never the live file. Ran. · Reason: NW-64 runs the queries of this research again after 14 days of use of the rework. The rework changes the tables, so the queries change; the method stays. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1680#issuecomment-7716710785) [2](https://github.com/audio-dog/cogwork/blob/research/work-items-that-waited/docs/research/work-items-that-waited-with-no-run-method.md)
- **MD-03** (decision, AFK, proof: none, a check after 14 days of use, not a build) The check of NW-64 stays. Its ticket is a `ready-for-human` ticket, and not a ticket for a build agent. The maintainer starts it when the maintainer has used the rework build for 14 days. An agent then works with the maintainer on a read-only copy of the stores of the maintainer (`~/.cogwork/control.db`, `~/.cogwork/telemetry.db`). The agent writes new queries for the one count of NW-64, and it writes the report. The research of issue 1680 saved no query. Its method is in `docs/research/work-items-that-waited-with-no-run-method.md` on the branch `origin/research/work-items-that-waited`. · Reason: The maintainer decided (2026-12-24). The check builds no code, and it reads the stores of the maintainer. NW-64 does not change. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537)
- **MD-10** (decision, AFK, proof: none, a check after 14 days of use, not a build) **The check of NW-64 counts an item at the time of the check.** An item counts when its condition is true then, it has no Run, and nothing shows the person why it waits (AS-4911). An item that waited earlier in the 14 days and got a Run later is in a second list of the report, and it does not count against the target of 0. · Reason: The maintainer decided (2026-12-24). The other reading counted each item that waited at any time in the 14 days. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537)
- **AS-4911** (assumption, open, AFK, proof: none, a check after 14 days of use, not a build) MD-03 keeps the check of NW-64, and no row says which item counts as stuck. The spec assumes this reading: an item counts when it has a true condition, no Run, and nothing that shows the person why it waits. An item that "Waits in the queue" with a reason that the page of the Work item shows does not count. The count compares the records of the providers (`gh`, Linear) with the store, and it does not use the function of the module `work-item-state` as its judge. · Reason: A reading of the session of 2026-12-24, and not a decision of the maintainer. It comes from NW-06, NW-63 and the reason of NW-64: "The judge must not be the design itself". · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
