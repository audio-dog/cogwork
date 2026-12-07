# 0044 — A blocked Work item starts on the stack of its blockers

- **Status:** accepted
- **Date:** 2026-12-02
- **Amends:** ADR [0035](./0035-freeze-output-actions-before-writing.md), engine ADR
  [0003](../../packages/engine/docs/adr/0003-base-divergence-resolved-in-follow-up-by-merging-the-base.md),
  engine ADR [0019](../../packages/engine/docs/adr/0019-full-runs-act-on-github-with-the-connection-token.md)
- **Builds on:** ADR [0043](./0043-trigger-observation-holds-condition-state-and-writes-only-decisions.md)
- **Amended by:** ADR [0045](./0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md).
  The agent places its pull request in a stack with Engine tools, GitHub is the authority for its
  position, and the record holds what the Tools did.

## Context

The _Issue is not blocked_ filter holds a Work item until each of its blockers closes. A blocker
closes when its pull request merges, so a chain of blocked items moves at the speed of review.

**The cost is chain depth, not slow review.** Measured on one Workspace (Linear, squash merges only,
3,301 pull requests merged in 90 days): the median time to merge is 19 hours, and the 90th
percentile is 117 hours. One project there has 28 Work items, 80 blocking relations, and a longest
chain of 10. A simulation of that graph with the measured latency, and reviews in parallel, gives
these medians:

| Start rule                                     | All code written | Last merge |
| ---------------------------------------------- | ---------------- | ---------- |
| Blocker merged (before this decision)          | 26 days          | 27 days    |
| A join waits for all blockers but one to merge | 11 days          | 15 days    |
| One stack (this decision)                      | less than 1 day  | 12 days    |

When reviewers take one pull request at a time, the last merge date is the same for each rule.

**Git.** Local experiments (`git 2.50.1`) show what a branch needs after the pull request below it
merges. After a merge commit it needs nothing. After a squash or a rebase merge, its diff against
the base shows the lines of the merged pull request, until the branch is rebased or the base is
merged into it. A merge of the base conflicts in two cases: the pull request below changed one of
its own lines after the branch was cut, or the branch changed a line that the pull request below
wrote.

**GitHub.** A live test, and a read of 34 stacks on a second repository, show these facts:

- REST calls and plain pushes build a native GitHub stack
  ([REST reference](https://docs.github.com/en/rest/pulls/stacks)). A stack accepts a branch that
  holds a merge commit, at creation and at merge.
- After a pull request in a stack merges, GitHub changes the base of the next one
  ([Merging stacked pull requests](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-stacked-pull-requests)).
  In 23 of 34 cases it also rewrote the head branch above with a force push. The cause of the other
  11 is not known.
- Outside a stack, a workflow filter such as `branches: [main]` does not run for a pull request
  whose base is a different branch
  ([Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)).
- When the base branch of an open pull request is deleted without a merge, GitHub closes that pull
  request.

The live test ran on this repository, on a temporary branch: pull requests #1414 to #1418, #1420,
and #1421.

**Harnesses.** An Engine tool reaches Claude Code, Codex, and Cursor through an MCP bridge that
calls the tool's code directly (`@tanstack/ai-sandbox`, `tool-bridge.ts`). The bridge gives no
schema check, no tool middleware, and no approval. A returned value is the one failure shape that
reaches each Harness with its fields.

The measurements, the experiments, and the reads of other tools were made on 2026-12-02. Their
notes are not in the repository, so this section holds each finding that the decision uses.

## Decision

**A second Trigger filter starts a blocked Work item early.** _Blockers have open pull requests_ is
a catalog entry beside _Issue is not blocked_, for each issue tracker. A Workflow author selects one
of the two on a Trigger. No Workspace setting turns it on, and the first filter does not change. The
Engine finds a blocker's pull request by its link key. Each open pull request counts, including a
draft. The pull request must come from the connected account or from an author with write access to
the repository, the same rule as the pull request Trigger source. Write access is the `admin` or
`write` permission that GitHub's collaborator permission read gives. The author association is not
enough: `MEMBER` includes an organization member who cannot push, and `COLLABORATOR` includes a
collaborator with read or triage access. A person without write access can open a pull request from
a same-repository branch, so that pull request does not count. When the Engine cannot read the
permission, the item waits, with the reason. A pull request from a fork does not count: it cannot be
in a stack. When the Engine cannot read the blockers or the open pull requests, the item waits, with
the reason.

**The Work item is stacked on the top of the stack that holds its blockers.** A **stack** is
GitHub's object: one line of pull requests, each with the branch of the one below as its base. An
open pull request that is in no stack is a line of one.

- No open blocker: the item starts from the Workspace base branch, as before.
- Each open blocker has an open pull request, and all of them are in one stack: the item is
  **stacked on** the top pull request of that stack. The top can be a sibling, not a blocker.
- An open blocker has no open pull request: the item waits.
- The blockers are in two stacks: the item waits until one is left.
- The Workspace requires linear history: the item waits until no open blocker is left, because the
  update below is a merge commit.

One Run at a time works on a stack, so each Run sees all the code below it. The Scheduler holds one
reservation for each pull request that items are stacked on. When the live read before the Claim
gives a different pull request than the last observed one, the item goes back and is offered again,
so two Runs are never stacked on one pull request. Items that are ready at the same time start in
the order that waiting work already has. There is no limit on depth: depth grows with the author's
own tickets (**Bound the resource, not the axis**).

**One decision has three readers.** The same selection decides the filter verdict, the start point
of the Run's worktree, and the base of the pull request. The Engine makes it at the live read
before the Claim and records it with the Claim. The record is the authority for what a branch was
cut from. GitHub is the authority for the state of each pull request (**Name the authority; derive
the rest**). The record cannot be derived: when GitHub changes a base after a merge, no level fact
names the pull request that the branch was cut from. The record stays when the Claim is released,
and a later Claim does not replace it. Start over removes it. The record is not a field of the
Claim that a Run Plan carries.

**The agent publishes the pull request with an Engine tool.** The tool, with the working name
`publish-pull-request`, runs deterministic code during the Run: a plain push, then the open pull
request for the branch on the correct base (it opens one if none exists), then the entry in the
GitHub stack (it creates the stack if the pull request below is in none). It returns its result as a
value, also on a failure, with the state that it reached. It checks its own input. When it opens a
pull request, it records it as a Workflow artifact of the Work item, so that Start over can close a
pull request from a Run that failed later. The Engine still cuts the branch, and the Engine still
does the push: the tool is Engine code.

A new action entry brings the tool to an Operation. It performs no write. A Workflow that does not
name the entry does not change. No approval can come before a tool call, so a Workflow that needs
an approval before a pull request opens keeps the _Open a pull request_ output action. An Operation
with the entry on a Harness that gives no Tools is a Run Plan rejection, not a failed attempt.

**When the tool fails, the agent can correct GitHub inside a limit.** With `gh`, on its own pull
request only, it can change the base, open it again, and add it to the top of a stack. It keeps the
comments, replies, and reviews of engine ADR 0019. It never merges, approves, closes, deletes a
branch, unstacks, or writes to a different pull request. The Run summary lists each write. These
rules are guardrails, as engine ADR 0019 says. The control is the read below.

**After the Run, the Engine reads GitHub once.** The Work item must have an open pull request in
the stack, on the correct base. If it does not, the attempt fails with that reason, and the
existing path follows: the Engine tries again, the agent can call the tool, and after three
failures the item parks. A `stuck` result parks as before. A pull request that the tool opened
stays open when the Run fails later.

**Two new Workflow templates carry the feature.** A stacked implement Workflow and a stack-aware
follow-up Workflow ship beside the coding pipeline template, each with its own
Operating-instructions package. In them the tool does each push, and no output action opens or
pushes a pull request. The existing templates and the shipped Operating Instructions do not change.
The follow-up template replaces the baseline follow-up in a Workspace: both have the same pull
request conditions, so a Workspace turns on one of the two.

**The follow-up Workflow updates a pull request that GitHub did not.** A new condition on the pull
request Trigger source, _Pull request is behind a merged pull request_, holds while the pull
request that an item was stacked on is merged and the item's branch does not hold the base that the
merge made. The source tests this with a compare read, because GitHub reports the mergeable state
`behind` only when a branch rule requires it. The follow-up agent merges the base into the branch,
and the tool pushes. A person merges each pull request into the base. Cogwork never does.

**A pull request that closes unmerged parks the items that are stacked on it.** The Park notice
names the two ways to continue: open that pull request again, or Start over the parked item. The
park clears when the pull request is open again. The park is derived from one stored fact, the
time that pull request closed, so a hand back cannot clear it while the pull request is closed. It
holds the issue only: a follow-up Run on the item's own pull request is a different Work item and
continues. An item that is not yet claimed waits, with the reason. Nothing is unwound: no Run ends,
and the Engine closes no pull request (**Decline, don't unwind**).

### What the Engine does for each change

Each row is a level that the Engine reads, not an event that it receives.

| Change to the pull request below        | Item not yet claimed                                | Item with a branch or a pull request                                                                                                                                                         |
| --------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| It gets new commits                     | Nothing. The Run starts from the head at the Claim. | Nothing. The item gets them when that pull request merges.                                                                                                                                   |
| It closes unmerged                      | The filter fails. The item waits, with the reason.  | The item parks, with a Park notice.                                                                                                                                                          |
| Its branch is deleted after that        | The same.                                           | GitHub closes the item's pull request. The park stays.                                                                                                                                       |
| It merges, by any merge method          | The blocker is closed. The filter is decided again. | GitHub changes the base and, in most cases, rewrites the branch. The Engine syncs the worktree before the next Run (engine ADR 0002). If GitHub did not rewrite it, the new condition holds. |
| A blocking relation is added or removed | The filter is decided again.                        | Nothing. The record stands.                                                                                                                                                                  |

### Where each Workspace fact comes from

| Fact                                                    | Source                                                                  |
| ------------------------------------------------------- | ----------------------------------------------------------------------- |
| Base branch, and whether linear history is required     | Workspace config, as engine ADR 0003 decided                            |
| Open blockers of an item                                | Issue tracker adapter                                                   |
| A blocker's open pull request: head, base, draft, stack | Source control provider, by link key                                    |
| The pull request below merged                           | Source control provider                                                 |
| Merge method                                            | Not read. Each rule tests the result, so it is correct for each method. |
| Head branches are deleted on merge                      | Not read.                                                               |

## Considered Options

- **A join waits until one blocker is left.** Rejected: almost half of the measured graph is joins,
  and the last merge comes three days later.
- **An Engine-owned integration branch for each join.** Rejected: it is not a shape that a stack
  accepts, and it adds a branch for each join that must stay current.
- **Move a sibling's pull request on top of a sibling.** It works with plain pushes (live test).
  Rejected for now: it changes a pull request that is in review, and the merge can conflict. One
  Run at a time on a stack makes it unnecessary. It stays open for blockers in two stacks.
- **A chain of pull requests with no native stack.** Rejected: GitHub updates the branches above a
  merge only in a stack, and a `branches` filter stops CI for a pull request outside one.
- **The `gh stack` extension.** Rejected: `push` and `submit` always use `--force-with-lease`
  ([`cmd/push.go:113`](https://github.com/github/gh-stack/blob/80b6d6e910cc1b7eaa26b961d7721ade21084fed/cmd/push.go#L113),
  [`cmd/submit.go:252-258`](https://github.com/github/gh-stack/blob/80b6d6e910cc1b7eaa26b961d7721ade21084fed/cmd/submit.go#L252-L258)).
  The REST calls do the same work with plain pushes.
- **Rebase and force push by the Engine.** Rejected: engine ADR 0019 keeps the plain push.
- **The Engine writes after the Run, as an output action.** Rejected for the new templates: when
  that write fails, the agent is gone and a person must continue. A tool lets the agent see the
  failure and act on it.
- **The output action stays as the check after the Run.** Rejected: the new templates must not run
  the old action. One read replaces it.
- **The Engine updates a dependent with no Run.** Rejected: it stops with no helper when one thing
  is wrong.
- **One tool for each step.** Cursor and the Codex connector do this (a convergence). Rejected:
  with one tool the agent cannot get the base or the stack wrong.
- **Start only when the blocker's checks pass.** Rejected: it adds a read for each blocker and
  saves little, because a push to the pull request below costs the item nothing.
- **A Workspace setting in place of a filter.** Rejected: a Trigger filter is where an author
  already states when an item is ready.
- **For a pull request that closes unmerged:** do nothing (silent, and GitHub can close the
  dependents), move the dependent to the base (rejected code can land), Start over the dependent
  automatically (discards work and review comments), or an agent rescue Run (no check proves the
  result). All rejected for the park.

## Consequences

- **ADR 0035:** a write that an Engine tool makes during a Run is not in an Action plan. It is not
  frozen, and no approval comes before it. A repeated call is safe because of GitHub's own keys:
  one open pull request for each head branch, and one stack for each pull request.
- **Engine ADR 0019:** a Run with the tool can make three more `gh` writes on its own pull request.
  Push stays with the Engine. GitHub can rewrite an Engine-owned branch in a stack, so a local
  branch can diverge from its remote with no push by the Engine.
- **Engine ADR 0003:** a branch behind its base is left alone, with one exception: a branch behind
  a merged pull request that it was stacked on.
- The tracker Trigger source reads one source control fact, the open pull requests with their head,
  base, and stack. The two ports stay separate (engine ADR 0004). A pull request that opens,
  closes, or merges changes the filter verdict of the items that its Work item blocks. Those items
  are dependent reads in the sense of ADR 0043.
- The Worktree manager cuts a branch from the head of a pull request. Its check before a pull
  request opens compares the head with that branch, not with the Workspace base branch.
- The Runs of one stack are serial: about 7.5 hours for the 28 items of the measured project.
- More pull requests are open at one time: 28 in the simulation, in place of 8. After each merge,
  CI runs again on each pull request that GitHub rewrote.
- The Engine can create a stack that holds a person's pull request. To unstack reverses it.
- A blocker whose branch does not match its link key has no pull request that the Engine can find.
  Its dependents wait, as before.
- A blocker whose only open pull request is from an untrusted author has no pull request that the
  Engine can find. Its dependents wait.
- The tool is proved on Claude Code first. Cursor has no test that passes an Engine tool.
- The strength of each borrow: a child cut from the head of the pull request below is a
  **convergence** (Graphite, Git Town, GitHub stacks, `spr`, Gerrit). One tool that makes the remote
  match the branch is a **borrow** from t3code's `pull_request_create`
  ([`tools.ts:687-712`](https://github.com/pingdotgg/t3code/blob/aa6a485a502f994d4215db3765adb70566bf44f1/apps/server/src/mcp/toolkits/pullRequests/tools.ts#L687-L712)).
  A returned value for a failure is a **convergence** (t3code, Cursor). No system that we read adds
  a pull request to a GitHub stack in its create call.

## Not in this decision

- An integration branch for a join across two stacks.
- A move of a pull request that is in review.
- The tool model for the other writes of the Engine.

## Open points

- Why GitHub did not rewrite the branch above in 11 of 34 cases.
- A stack that the Engine builds on a base branch with rules or a merge queue. The live test used a
  branch with no rules.
- The time limit of an MCP tool call in Cursor.
