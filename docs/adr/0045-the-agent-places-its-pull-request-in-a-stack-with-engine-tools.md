# 0045 — The agent places its pull request in a stack with Engine tools

- **Status:** accepted
- **Date:** 2026-12-07
- **Amends:** ADR [0044](./0044-a-blocked-work-item-starts-on-the-stack-of-its-blockers.md), engine ADR
  [0019](../../packages/engine/docs/adr/0019-full-runs-act-on-github-with-the-connection-token.md)
- **Builds on:** the direction of the wayfinder map
  [#1510](https://github.com/audio-dog/cogwork/issues/1510): what the Engine does before and after a
  Run becomes a Tool that the agent calls during the Run. This decision is a pilot of that direction.
- **Amended by:** ADR [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md)
  (2026-12-10). Rules 1 to 4 stand. In the shell they are held only by the instructions of the
  stacked Workflow templates: the stacked command rules, the agent push rules and the blocked push
  URL go. Rule 2 stays in the Tools. The option "the agent pushes as it wants" is now the answer for
  the whole product: Cogwork has no push rule of its own. The mechanisms stay on `main` until the
  build ticket that deletes them closes.
- **Amended by:** ADR [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md)
  (2026-12-14). `stack-state`, `publish-pull-request` and `restack-pull-request` stay as Cogwork
  Tools, because a Run that joins two stacks needs a fact that one agent cannot see.
  `verify-publication` goes: the `result` Tool does that check, so the read "After the Run" is a
  part of that Tool call and the agent can correct what it finds. A Tool failure that names a time
  does not end the attempt by itself; the agent decides.
- **Amended by:** ADR
  [0067](./0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md)
  (2026-12-15). The key of a Branch lease is one Repository and one branch name, and a Run holds a
  lease for each Repository of its worktree folder. A chat thread takes no lease. A stack Tool takes
  the lease of each branch that it changes for the time of the call, also in a chat thread; when a
  Run holds the lease, that call fails and names the Run.

## Context

ADR 0044 lets a blocked Work item start on the stack of its blockers. The Engine decides the
position once, at the live read before the first Claim. It records that decision, cuts the branch
from it, and after the Run it checks the pull request against the record. A later Claim does not
replace the record.

The first live use ran on one Workspace on 2026-12-06 and 2026-12-07. Ten Linear items of one
project were stacked on a GitHub stack that a person had started. The stack grew to nine pull
requests, and a second stack of two pull requests formed. These facts come from the Control store,
the Run summaries, and GitHub:

- **A frozen position went stale three times.** An item failed before it published. The Scheduler
  released the reservation of the stack when the attempt ended. A sibling then took the same
  pull request and published on top of it. The retry kept its old record, so its pull request
  pointed at a pull request that was no longer the top, and GitHub refused the stack entry.
- **One stale record made a second stack.** The refused pull request stayed open outside the
  stack. The next item was stacked on it, and its publish made a new stack. Two items that are
  blocked by both lines now wait, because their blockers are in two stacks.
- **Nobody could correct the decision.** The check after the Run failed the attempt, and the retry
  read the same record. The agent saw the refusal, but its rules forbid each write that would
  correct it.
- **Two Runs used one worktree.** The implement Run of an item and the follow-up Run of that item's
  pull request ran at the same time on one branch. The second Run stopped, because the files
  changed while it ran its gate.
- **A publish failed with a wrong cause.** When the GitHub rate limit was used up, the credential
  read failed, and the Tool reported "Run `gh auth login` and retry". ADR
  [0046](./0046-each-provider-credential-has-one-request-budget.md) owns that failure.

Each failure is the same shape: the Engine made a decision before the Run, the decision went stale,
and nothing during the Run could correct it. The map's direction replaces that shape: the Engine
gives the agent reliable Tools and facts, and the agent decides.

## Decision

**The Engine computes, the agent decides, Tools act, and GitHub is the authority.** The deterministic
code of ADR 0044 stays. It moves out of the steps before and after the Run and into Tools that the
agent calls when it needs them. The Tools enforce the rules below; the instructions do not.

### Facts: a read Tool

`stack-state` returns the facts that the Engine used to decide alone:

- the open blockers of the Work item, and the open pull request of each blocker;
- each stack that holds one of them, its pull requests in order, and its top;
- the author of each pull request, and if it is the connected account;
- the commit that this branch was cut from, and how far the branch is behind each top;
- the GitHub rate limit that remains.

It writes nothing. Its result is information, not a decision.

### Actions: small Tools on the agent's own pull requests

- `publish-pull-request` pushes the branch, opens or updates its pull request on the base that the
  agent names, and places it in the stack. The default base is the top that `stack-state` gives. A
  force push is an option, and it always uses a lease, so it never deletes a commit that GitHub or a
  person added after the agent's last fetch.
- `restack-pull-request` changes the base of one pull request and places it in a stack.
- `verify-publication` reads GitHub and says if the Work item has an open pull request in a stack that
  holds its blockers. The agent calls it before it ends.

Each Tool is idempotent. Each one returns a failure as data, with its cause and the state that it
reached: for example "rate-limited, retry after 10:06", "refused: #33405 is not the top", or "wrong
base: the top is `rec-4504`". The agent can fall back to `git` and `gh` in the shell.

### What the agent may do

The maintainer decided these on 2026-12-07:

1. **The agent can move its own pull request at any time,** also after review has started. It can
   force push when it judges that one is necessary to get the branch and the pull request into the
   correct state. It writes a comment on the pull request that says what moved and why.
2. **The agent never writes to a pull request that another person opened:** no push, no base change,
   and no comment. Such a write is a separate session that is not automated. When another person's
   pull request is the problem, the agent stops with a note to the person who owns the Workspace.
3. **A Run can join two stacks.** It can restack the pull requests of other Work items when the
   connected account opened each one. It takes the branch lease of each branch that it changes, and it
   writes a comment on each pull request that it moves. When one pull request in the line belongs to
   another person, it does not join, and it stops with a note.
4. **The Tool is the normal push path.** The shell is the fallback when the Tool cannot do what is
   necessary. A force push from the shell uses `--force-with-lease`. It goes only to a branch that
   this Run may change under rules 1 and 3, and never to `main`, the Workspace base branch, or the
   branch of another person. The Run summary lists each push. A wider rule for the whole product stays
   open on [#1524](https://github.com/audio-dog/cogwork/issues/1524).

`restack-pull-request` and `publish-pull-request` refuse a pull request that the connected account
did not open, so rule 2 holds in the Tool and not only in the instructions.

### Records of what was done

The Tools write the record when they act: the commit that the branch was cut from, and the base and
stack that the pull request was published on. They write it as a Workflow artifact of the Work item.
Nothing that the Engine writes at the Claim is trusted over GitHub later.

GitHub is the authority for the position of each pull request. The follow-up Workflow, the
_Pull request is behind a merged pull request_ condition, and the check after the Run read GitHub
first and the record second. A person can therefore move a pull request, and the next Run accepts
the move. Start over removes the record, as before.

### What stays in the Engine

These stay in the Engine because one agent cannot see the facts that they need, not because the
Engine constrains the model:

- **The Claim.** No two Runs act for one Work item.
- **The branch lease.** One Run at a time works on a branch, across all Work items. The implement Run
  of an item and the follow-up Run of its pull request share a branch, so they never run at the same
  time. A join takes the lease of each branch that it changes.
- **The request budget** of ADR 0046, shared by every caller of one credential.
- **A default start point.** The Engine cuts a new branch from the top that the filter selected at
  the Claim. It is a hint: the agent checks it with `stack-state` before it publishes.
- **One Run at a time on a stack,** for now. When each Run restacks at publish, two Runs on one stack
  are safe, and the cost is more merge conflicts. The limit stays until the restack Tools have run on
  real stacks. Then the conflicts are measured, and the limit is decided again.

The Trigger filter _Blockers have open pull requests_ of ADR 0044 does not change. It decides when an
item can start, not where its pull request goes.

### After the Run

The Engine reads GitHub once, as before. The expected position comes from GitHub's stack, not from a
record: the Work item must have an open pull request in a stack that holds its blockers. When it does
not, the attempt fails and the existing path follows. A Tool failure that names a time, such as a
rate limit, ends the attempt with that time, and the Engine resumes the item after it.

## Considered Options

- **The Engine selects the position again at each Claim and restacks the worktree before the Run.**
  Rejected. It is a decision before the Run again: when the top moves during the Run, nothing can
  correct it, and a join still needs a person.
- **Hold the reservation of the stack while an item has a record and no pull request.** Rejected. One
  item that is stuck stops each item above it.
- **Keep the record as the authority and add checks.** Rejected by **Fix the class, not the
  instance**: each check covers one way that the record goes stale.
- **Only the Tool pushes, with a `force` option.** Rejected: when the Tool fails, the agent has no
  path left. The map's direction is a reliable Tool first and the shell as the fallback.
- **The agent pushes as it wants.** Deferred to #1524, where the maintainer decides it for the whole
  product.
- **A merge of the other stack's top into the agent's branch, in place of a join.** Rejected: the
  pull request then shows the code of the other stack until that stack merges.

## Consequences

- **ADR 0044 changes in these parts:** "One decision has three readers" (the readers now read GitHub
  first); "The agent publishes the pull request with an Engine tool" (more Tools, and the agent names
  the base); "When the tool fails, the agent can correct GitHub inside a limit" (replaced by rules 1
  to 4); "After the Run, the Engine reads GitHub once" (the expected position comes from GitHub); and
  the rejected option "Move a sibling's pull request on top of a sibling", which is now permitted for
  the connected account's pull requests. The rest of ADR 0044 stands, including the filter and the
  park of a pull request that closes unmerged.
- **Engine ADR 0019 changes:** the Engine no longer owns each push. A Run that has the stack Tools can
  push its own branches as rule 4 says, and it can force push them with a lease.
- **The stacked command rules and the two stacked Operating-instructions packages change with the
  Tools.** Today they deny `git push`, ref writes, and the stack writes that rules 1, 3 and 4 permit.
- **The Run Plan gives each stacked Run the new Tools.** The implement Run no longer needs a Work
  Context field for its base branch: `stack-state` gives it.
- **A Workspace that has stale records from ADR 0044** keeps them until the Tools read GitHub first.
  The pull requests of those items can then be restacked by a Run or by a person.

## Open points

- When "one Run at a time on a stack" can go, after the conflicts are measured.
- How a Run that joins stacks reports the move to a person who reviews a moved pull request.
- The time limit of an MCP Tool call in Cursor and Codex, from ADR 0044, applies to each new Tool.

## Measured: how GitHub moves a stacked pull request

[#1665](https://github.com/audio-dog/cogwork/issues/1665) measured these facts on 2026-12-21 with
temporary pull requests on `audio-dog/cogwork` (#1790 to #1794, API version `2026-03-10`). They decide
how `restack-pull-request` joins two stacks.

- `PATCH /pulls/{n}` with a new `base` fails with `422` while the pull request is in a stack, at each
  position: "Cannot change the base branch because the pull request is part of a stack."
- No request takes one pull request out of a stack. `POST /stacks/{n}/remove` is `404`.
  `POST /stacks/{n}/unstack` ignores a body and removes each unmerged pull request.
- When no pull request stays, the unstack returns `204` and the stack is gone: a read of it is
  `404`.
- After the unstack, each pull request keeps its base. The line order stays on GitHub, in the bases.
- `POST /stacks/{n}/add` takes several pull requests in one request and appends them in order on the
  top. It refuses a pull request that is in a stack (`422`, "already part of a stack"). It accepted
  a first pull request whose base was not the head of the top, so the Tool sets the base before it
  adds, and does not rely on GitHub to check it.
- `POST /stacks` needs two pull requests or more (`422`).

So the Tool joins in this order: it unstacks the stack of the line, changes the base of the bottom
pull request, and adds the line on the new top in one request. When a step fails, the line is out of
every stack but keeps its bases, so a retry reads the line from GitHub and finishes it. The Tool needs
no record of the line.
