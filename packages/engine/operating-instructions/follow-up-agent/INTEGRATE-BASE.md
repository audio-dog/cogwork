# Integrate the base

Step 2 of the [Follow-up agent](INSTRUCTIONS.md).

If the resumed worktree already has a merge in progress, finish it or abort it before anything else.

If [step 1](INSTRUCTIONS.md#1-read-the-state) found the base diverged, or found the branch behind on a round with a failing check or a commit, bring `main` back into the branch before touching checks. Do this in your working tree now; commit it at [step 5](INSTRUCTIONS.md#5-commit-and-summarize), after the gate is green. Integrating first also tells you which check failures were only the conflict — those clear on their own — and which are real.

**Default — merge the base.** Merge `main` into the PR's branch and resolve the conflicts. It grants no new authority: the merge commit is review-safe (it doesn't re-anchor in-progress review comments or drop reviewers' "viewed" state) and it disappears when the PR is squash-merged.

**Linear-history repos.** If the workspace's `linearHistory` flag is set, do not merge or rebase (the engine only plain-pushes). Only behind: skip this step. Diverged: escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary).

**Install with the `worktree-setup` tool, never by hand.** The sandbox denies writes to the package manager's store, so `pnpm install` fails inside the Run. The `worktree-setup` tool runs the Workspace's configured worktree setup — the dependency install — in this worktree, outside the sandbox. It takes no input. Call it when the worktree has no installed dependencies, and after the integration changes a dependency manifest or a lockfile, before you run the gate. Its result has one of three statuses:

- `completed` — go on.
- `failed` — the result names the command, its exit code, and the end of its output. The gate cannot run, so that is a real block: escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary) with those three facts.
- `unconfigured` — the Workspace declares no worktree setup, and nothing ran. When the gate commands run without an install, go on. When they do not, escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary) and say that the Workspace declares no worktree setup.

Never install dependencies by hand, and never get around the sandbox — for example by downloading a package manager or moving its store.

**A `pnpm-lock.yaml` conflict is not a hand-merge.** Leave the conflict markers in place and call the `worktree-setup` tool — when the Workspace's configured install may update the lockfile, pnpm reads both sides, reconciles them against the merged `package.json` files, and writes a valid lockfile — then `git add pnpm-lock.yaml`. A configured install that refuses to update the lockfile (for example one with `--frozen-lockfile`) fails here; that failure is a real block, and so is an `unconfigured` result. Never hand-edit the lockfile, and never delete-and-regenerate it; both risk a tree that no longer matches what either branch actually resolved.

If the conflicts are ones you genuinely cannot resolve, escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary) rather than guessing.

Completion: `main` is integrated in your working tree and any conflicts are resolved. Never resolve a conflict by discarding a reviewer's or the base's intent you don't understand.
