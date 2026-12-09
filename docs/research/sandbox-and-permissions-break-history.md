# Sandbox and permissions: break history

**Answer.** The record shows two causes, and it supports a third as **inference**. First, most failures come from a sandbox that Cogwork configures but did not write (the Claude Code and Codex Seatbelt profiles): each real tool (pnpm 12, prek, `gh`, git, a test that binds a socket) needs a path, a socket, or an operating-system service that no rule listed until a Run failed. Second, each fix adds one exception, one rule, or one layer, and the review of that fix finds the next gap: 10 of the 39 timeline rows from 2026-11-19 come from a review or a security follow-up, and the Worktree setup chain went from one absent Tool to a new sandbox and two sets of parked Runs in four days. Third (**inference**), the Run that writes a fix cannot run the sandbox that it changes, because a nested Seatbelt start exits 71, each CI job runs on Ubuntu, and a Run cannot bind a local socket, so a change gets its first real test after the daemon restarts. The earlier note found no harmful command that a restriction stopped in 947 Runs.

Date: 2026-12-09. Source: the tracker `audio-dog/cogwork` through the `gh` CLI, and git at `18e512be7`. This note gives facts. It gives no recommendation.

## Parts

| File | Content |
|---|---|
| [Timeline part 1](sandbox-and-permissions-break-history-timeline-1.md) | 2026-12-05 to 2026-12-09, 16 rows |
| [Timeline part 2](sandbox-and-permissions-break-history-timeline-2.md) | 2026-11-19 to 2026-12-04, 23 rows |
| [Timeline part 3](sandbox-and-permissions-break-history-timeline-3.md) | 2026-08-20 to 2026-11-18, 21 rows, and the items that are not in the timeline |
| [Chains](sandbox-and-permissions-break-history-chains.md) | Eight chains, with the evidence for each link |
| [Open issues, and who wrote the policy](sandbox-and-permissions-break-history-open-and-authors.md) | Nine open issues; the count of Run-made and person-driven pull requests |

## Labels

| Label | Meaning |
|---|---|
| **ran** | A command gave the fact. The command is in the text. |
| **read in the issue**, **read in the pull request** | The body or a comment states the fact. |
| **read in source** | The file or the commit at `18e512be7` states the fact. |
| **read in the earlier note** | The research note of 2026-12-03 states the fact. Section 7 names it. |
| **inference** | A conclusion of this note. The record does not state it. |

## 1. Timeline in numbers (2026-11-19 to 2026-12-09)

The three timeline parts have one row for each break, finding, or policy change. The counts below are **ran** on those tables for the row totals, and **inference** for the sort of each row.

| Kind of row | Rows | Share of 39 |
|---|---|---|
| A tool, a Run, or a test failed because of a restriction | 19 | 49% |
| No such failure: a review finding, a rule gap, a new rule, or a design change | 19 | 49% |
| A tracker error (an issue closed by accident) | 1 | 3% |

| Layer that the 19 failure rows name | Rows | Who wrote the layer |
|---|---|---|
| Harness native sandbox: Claude Code in each row, Codex also in three (pnpm store, prek log, `gh` TLS, `.vscode/`, local socket, process list) | 11 | The Harness vendor. Cogwork turns it on and adds grants. |
| Worktree setup sandbox | 2 | Cogwork (2026-12-05) |
| Worktree setup environment (`CI=true`) | 1 | Cogwork |
| A read deny on `.env` files | 1 | Not Cogwork. The source is not verified. |
| Permission profile `read-only` (approval with no person) | 1 | Cogwork setting of a Harness mode |
| Harness Subagent permissions | 1 | Not determined |
| Settings isolation (`--setting-sources ""`) | 1 | Cogwork |
| Command deny rules and the blocked push URL | 1 | Cogwork |

| What the fix added (a row can count two times) | Rows |
|---|---|
| A new rule, or a change to a rule | 13 |
| Nothing (open, closed with no change, or documents only) | 13 |
| A new layer, mechanism, Tool, or Harness | 6 |
| A new exception (a grant) | 5 |
| A new instruction to the agent | 5 |
| A removal | 5 |
| A change outside the repository (Workspace setup commands) | 1 |

## 2. Chains

Eight chains are in the [chains file](sandbox-and-permissions-break-history-chains.md). The longest is the Worktree setup chain, with 11 steps from 2026-12-04 to 2026-12-08. The record states its links. The triage text on the symlink issue says that the fix of the first issue "created" the second, and that the fix of the second "created" the third (**read in the issue**). The last pull request says that an earlier fix "removed the `/private/tmp` grant" (**read in the pull request**).

## 3. Classes of root cause

A row can have more than one class. Classes a to i are from the brief. Classes j, k, and l are new, because the record has rows that fit none of a to i. The counts are **ran** on the class column of the timeline tables; the class of each row is **inference**.

| Class | Meaning | From 2026-11-19 (39 rows) | Before (21 rows) | Total |
|---|---|---|---|---|
| a | A tool writes outside the worktree, or to a path that the sandbox protects | 8 | 4 | 12 |
| b | A tool needs a local socket, a network host, or an operating-system service | 3 | 5 | 8 |
| c | A tool needs a credential or a trust store | 4 | 1 | 5 |
| d | A read deny changes what a tool sees | 1 | 0 | 1 |
| e | The policy differs between Harnesses | 5 | 9 | 14 |
| f | A rule matches text, and it misses or matches too much | 7 | 0 | 7 |
| g | The sandbox hides information, so the agent guesses or goes around | 6 | 0 | 6 |
| h | A review or a security follow-up added a rule, a layer, or an open issue | 10 | 0 | 10 |
| i | The Run or CI could not run the real sandbox or the real tool | 12 | 2 | 14 |
| j | An engine setting (environment, settings isolation) changes how a tool behaves | 2 | 2 | 4 |
| k | A rule asks a person, and a Run has no person | 1 | 1 | 2 |
| l | The premise of a fix was false | 4 | 0 | 4 |
| none, other | A design change with no break; a tracker error | 2 | 3 | 5 |

The four rows of class l: a commit expected pnpm 12 to keep its store in the worktree; a brief said that `TMPDIR` was writable in both sandboxes; a glossary said how Claude Code matches a rule; one more row shows the same glossary claim when it was written.

## 4. Who wrote the policy

From 2026-11-19, 31 pull requests changed a restriction. A Run made 27 (24 merged, 3 closed). A person-driven session made 4 (3 merged, 1 closed). The sign of a Run is the engine's write marker in the pull request body (**read in source**, **ran**). The limit: each author and each commit author is `taylorfsteele`, so the record shows the form of the pull request and not who chose its content. The details are in the [authors file](sandbox-and-permissions-break-history-open-and-authors.md).

## 5. Churn

**Ran**, in the worktree, for each path: `git log --oneline --follow 18e512be7 -- <path> | wc -l`, the same with `--since=2026-11-09`, and `git log --follow --format='%cs' 18e512be7 -- <path> | tail -1`. No merge commit is in the counts. The word (added) marks a file that the brief did not list.

| File | First commit | Commits | Commits from 2026-11-09 |
|---|---|---|---|
| `apps/cli/src/platform-setup-sandbox.ts` | 2026-12-05 | 5 | 5 |
| `packages/engine/src/run-access.ts` | 2026-11-30 | 3 | 3 |
| `packages/engine/src/tools/sandbox.ts` | 2026-08-11 | 7 | 2 |
| `packages/engine/src/tools/policy.ts` | 2026-08-11 | 15 | 7 |
| `packages/claude-code/src/harness-native-arguments.ts` | 2026-12-01 | 5 | 5 |
| `packages/claude-code/src/harness.ts` | 2026-09-02 | 46 | 23 |
| `packages/codex-cli/src/harness.ts` | 2026-08-19 | 72 | 15 |
| `packages/engine/src/external-harness-runtime-launch.ts` | 2026-11-20 | 6 | 6 |
| `packages/engine/src/external-harness-runtime-local-process.ts` | 2026-12-01 | 3 | 3 |
| `packages/engine/src/stacked-command-rules.ts` (added) | 2026-12-03 | 6 | 6 |
| `packages/engine/src/worktree-setup-tool.ts` (added) | 2026-11-19 | 7 | 7 |
| `apps/cli/src/platform-worktree-fs.ts` (added) | 2026-12-04 | 4 | 4 |
| `apps/cli/src/platform.ts` (added) | 2026-07-30 | 57 | 22 |
| `packages/engine/src/external-harness-runtime.ts` (added) | 2026-09-01 | 67 | 17 |
| `packages/cursor-acp/src/harness.ts` (added) | 2026-07-30 | 60 | 15 |
| `packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md` (added) | 2026-07-30 | 36 | 8 |
| `packages/engine/operating-instructions/follow-up-agent/INSTRUCTIONS.md` (added) | 2026-07-31 | 39 | 12 |

Notes, each **ran** with `git log --follow --format='%cs %h %s'`:

- Eight of the 17 files are 30 days old or less, so each of their commits is in the last 30 days.
- `platform-setup-sandbox.ts` got its five commits in three days (2026-12-05 to 2026-12-07). It has 184 lines.
- `tools/policy.ts` got five of its 15 commits from 2026-12-03 to 2026-12-08. Each of the five changes deny rules.
- The two commits to `tools/sandbox.ts` in the last 30 days are one format change and one lint change for the whole repository. The larger files also have such commits. The counts do not remove them.
- At least two of the new files came from a split that the pre-commit hook for file size forced (**read in the pull request**: [#1320 fix(claude-code): allow claude.ai connector read tools in read-only Runs](https://github.com/audio-dog/cogwork/pull/1321), [#1580 fix(cli): accept dot-dot names inside the worktree and stop retrying deterministic setup failures](https://github.com/audio-dog/cogwork/pull/1581)).

## 6. Open today

Nine open issues are about a restriction. Seven have the label `ready-for-human`. The list is in the [open issues file](sandbox-and-permissions-break-history-open-and-authors.md).

## 7. What stopped nothing

This section cites the earlier note and does not count again. Source: `docs/research/runs-stopped-by-cogwork-restrictions.md` on the branch `research/runs-stopped-by-restrictions`, dated 2026-12-03, for [Research: Runs that stopped because Cogwork restricted the agent](https://github.com/audio-dog/cogwork/issues/1517). Each row is **read in the earlier note**. Its base is 947 Runs with Run events.

| Restriction | Runs that met it | What it stopped |
|---|---|---|
| `git push` kept for the engine | 92 | No Run stopped. Two Runs pushed with the URL. |
| Pull request creation kept for the engine | 0 | Nothing |
| Operation command deny list | 0 | Nothing |
| Hard-deny rules | 3 | Three false matches. One Run split a string to get past the rule. |
| `read-only` with no shell | 3 of 64 Triage Runs | Nothing harmful |
| MCP read Tools only (ADR 0042) | 0 | Nothing |
| Allowed network domains | No case | Nothing |

The earlier note says: no harmful command was stopped, because no agent tried one. It found no real `gh pr merge`, `gh pr review --approve`, `gh pr close`, `gh pr create`, force push to `main`, delete of a home path, or download piped to a shell. It also records that a restriction caused a worse action: one Run committed a `node_modules` symlink, 17 Runs wrote a lockfile by hand, and one Run split a string. This research adds one case of the same kind: an agent committed with `--no-verify`, because the sandbox stopped the hook's stash (**read in the pull request**: [#1567 fix(engine): trust a GitHub author only when the repo permission gives write access](https://github.com/audio-dog/cogwork/pull/1570)).

## 8. What this research could not determine

| Question | Why not |
|---|---|
| Why [Full Runs open local sockets in a private folder and bind localhost](https://github.com/audio-dog/cogwork/issues/1223) closed as completed on 2026-12-07 | The timeline has a close event by the maintainer with no comment and no linked change (**ran**: `gh api repos/audio-dog/cogwork/issues/1223/timeline`). |
| Whether the local socket block is still there | No Run was started. The source has no socket grant, and pull requests through 2026-12-08 report the failure. |
| Whether a real Seatbelt test of the setup sandbox has run | Each pull request says that it did not run. The record has no later statement. |
| Whether Worktree setup works for each Workspace after the fix of 2026-12-08 | The record has no Run result after that merge. |
| The source of the `.env` read deny, and the cause of the hidden processes | The two open issues say that the cause is not verified. |
| Whether a shell `git push` can authenticate in the Harness sandbox | The open issue asks for this proof. |
| Who chose the content of a Run-made pull request | See section 4. |
| The exact number of pull requests that report a sandbox block | GitHub search gives 94 of 320 pull requests from 2026-11-19 for the text `listen EPERM` (**ran**: `gh api -X GET search/issues -f q='repo:audio-dog/cogwork is:pr "listen EPERM" created:>=2026-11-19'`). The search does not match exact text in each case. |
| Whether the keyword search found each item | 39 keyword searches gave 432 items. Each search has a limit of 100 results. |
| The fix for three early items in timeline part 3 | The research did not read their pull requests in full. |
