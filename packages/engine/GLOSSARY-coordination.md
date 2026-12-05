# Engine glossary: Coordination and worktrees

Part of the [engine glossary](./GLOSSARY.md).

**Coordination module**:
The authority-neutral fold over claims, attempts, parks, handbacks, source revisions, lineage, and what an item is **stacked on**. Every item's records live in the Control store, issue-backed items included (ADR 0036). A **hand-off** means only a Workflow Transition routing to another Operation; coordination never uses it to mean escalation or explanation.
_Avoid_: Coordination tracker, role write, hand-off explanation, follow-up marker

**Refused claim**:
A claim the coordination authority will not accept, such as a claim on an item whose source revision was never observed. Distinct from a _contended_ claim (`claim-held`), which the scheduler avoids by offering only unclaimed admissions. A refused claim is not _exhausted_: no run started, so there is no attempt record and no `RunStatus`.
_Avoid_: Contended claim, stale claim (one we release), exhausted (a run that gave up after trying)

**Park notice**:
The one marked comment the Coordination module posts on a parked issue: the park reason and the Attention command that continues the item. It is Workflow output for a person, never a coordination record, so nothing reads it back. The raw failure behind an `exhausted` or `write-failed` park stays in Cogwork. The notice posts on a fiber that the Coordination layer owns, so a park returns before the tracker write ends. A notice that does not post is logged, and the park stands (ADR 0036).
_Avoid_: Coordination comment (the deleted fixed-pipeline ledger), stuck comment (every park kind gets one)

**Worktree manager**:
The git worktree lifecycle for the repos cogwork _drives_: ensure a branch's checkout exists, list it, remove it, and reconcile away idle ones. Every `full` Run's worktree, implement and follow-up, blocks its normal push path with a worktree-only invalid `pushurl`: the Engine owns push. For a follow-up, the Engine pushes the head when it is ahead of its remote branch. Before the Engine opens a pull request, it refreshes the base and requires the local Engine-cut head to be ahead. The Engine then pushes that head through the selected remote's explicit URL. Pull request readiness does not depend on a Run worktree still existing. A Run holds its worktree until the Run ends. Then, on every exit, the manager records a merge, rebase, or cherry-pick that is still in progress in the worktree's own Git config: the operation, the object its state file names, and the branch head. The next Run of the item gets that worktree as it is, and its Work Context names the operation and its unmerged paths. An operation that does not match the record — one a person started, or one that changed — refuses the worktree with `operation-in-progress`, also when the Run resumes a Session. The manager never aborts, continues, or commits an operation that it did not start. "Reconcile" here means worktree cleanup: the maintenance heartbeat keeps the worktrees of open tracker items, open pull requests, and running Runs, and removes the rest. It runs only the **Worktree setup** a driven workspace's config declares; it is not the setup a coding harness runs when it opens a worktree of _this_ repo to work on cogwork itself — that is a repo-local developer concern, deliberately kept separate (see ADR 0005).
_Avoid_: Checkout, clone, worktree setup (that is one step the manager runs, not the manager)

**Worktree setup**:
The linked paths (`linkPaths`) and setup commands (`setup`) a driven workspace's config declares. The Worktree manager runs them in a Run's worktree, outside the sandbox: when it prepares the worktree, and again when the agent calls the `worktree-setup` engine tool. Every writable Run with a worktree gets that tool. When the Workspace declares no setup, the tool runs nothing and reports `unconfigured`. The agent cannot choose the commands or the directory.
_Avoid_: Install step, bootstrap

**Branch divergence**:
A worktree branch holding commits its remote branch lacks while the remote holds commits the branch lacks, so no fast-forward can bring them together. The worktree manager resolves it by rebasing the local commits onto the remote; when that rebase will not apply, the divergence is a non-retryable prepare failure that hands the item to a human with its commits untouched (see ADR 0002).
_Avoid_: Conflict (that's one reason a rebase fails), drift, stale branch (that's just being behind)

**Base divergence**:
A pull request's branch and its base branch (`main`) have each gained commits the other lacks and those commits overlap, so the branch can no longer merge into the base. The engine reads it from the source control provider's mergeable signal (GitHub's `dirty`) on the pull request Trigger source's poll and treats it as a **follow-up trigger** in its own right — one the agent clears by working, which is what qualifies it (see ADR 0013); the follow-up agent integrates the base with a merge commit, and the Engine pushes it to the same branch (see ADR 0003). The Engine pushes only with a plain push, so where the repo requires linear history the agent escalates instead of rebasing. A branch merely _behind_ its base (no overlap, still mergeable) is not this and is left alone. The one exception is a branch behind a merged pull request that it was **stacked on** (ADR 0044).
_Avoid_: Branch divergence (that's the branch versus its own remote, not the base), merge conflict (one reason integrating the base fails), stale branch (that's merely behind)

**Stack**:
GitHub's own object: one line of pull requests, each with the branch of the pull request below as its base, and the Workspace base branch below the bottom one. Cogwork uses GitHub's word. The Engine puts the pull request of a blocked Work item in the stack that holds the open pull requests of its blockers, and one Run at a time works on a stack. A stack has no branches, so an item whose blockers are in two stacks waits until one is left. GitHub can rewrite the head branch of each pull request above one that merges, so an Engine-owned branch in a stack can change with no push by the Engine (ADR 0044).
_Avoid_: Chain (pull requests that line up, but that GitHub does not hold as a stack), train, queue (a merge queue is a different GitHub object)

**Stacked on**:
The relation between a Work item and the open pull request directly below its own in a **stack**. The Engine cuts the item's branch from the head of that pull request, and the item's pull request has that pull request's branch as its base. When that pull request merges, the item's pull request has the base that it had. The `publish-pull-request` tool opens the pull request on that base and puts it in the stack, and the read after the Run requires both. The Engine decides it at the live read before the Claim and records it with the Claim, because GitHub does not keep it after it changes a base. The record stays when the Claim is released, and a later Claim does not replace it. Start over removes it. The pull request below can belong to a blocker or to a sibling.
_Avoid_: Parent / child (fan-out's lineage), base (the Workspace base branch), blocker base, depends on

**Workspace registry**:
The Control-store-backed set of registered workspaces and Workspace-input failures, held in a cell folded from workspace management acts. Register mints each `WorkspaceId`. Loading resolves the selected worktree remote (`origin` by default) and derives one GitHub `owner/repository` for any GitHub tracker or source control provider; register, update, refresh, and re-bind therefore follow the checkout instead of stored repository text. A required missing or unsupported remote makes that Workspace input fail. Update replaces the mutable non-path record and leaves Private workspace overlays intact. Re-bind changes only its checkout path. Deregister removes it from the cell before the next scheduler pick, while a Run already holding its workspace value finishes normally. Each act publishes the matching workspace change or removal. The engine's view of which repos it is driving.
_Avoid_: Config store. Distinct from the harness runner map, which is also a "registry" of sorts.
