# Sync and integrate the base

Step 2 of the [Stacked follow-up agent](INSTRUCTIONS.md). Do it in your working tree, before you touch a check. Integrating first also tells you which check failures were only the conflict — those clear on their own — and which are real.

If the resumed worktree already has a merge or a rebase in progress, finish it or abort it before anything else.

## Sync a rewritten branch

After a pull request below merges, GitHub can rewrite this branch with a force push onto the new base. The engine does not sync a resumed worktree, so your local branch keeps the old history, and the plain push of the `publish-pull-request` tool fails. Sync before you change a file:

1. Run `git rev-list --left-right --count HEAD...origin/<branch>`. The first count is the commits that only `HEAD` has, and the second count is the commits that only `origin/<branch>` has.
2. When the second count is zero, the branch is in sync. Go to [Integrate the base](#integrate-the-base).
3. When only the first count is zero, run `git merge --ff-only origin/<branch>`.
4. When both counts are not zero, GitHub rewrote the branch. Read the head before the rewrite from GitHub — the tool pushes to the remote URL, so no local ref records your last push:

   ```sh
   gh api graphql -F owner=<owner> -F repo=<repo> -F number=<n> -f query='query($owner: String!, $repo: String!, $number: Int!) { repository(owner: $owner, name: $repo) { pullRequest(number: $number) { timelineItems(last: 1, itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) { nodes { ... on HeadRefForcePushedEvent { beforeCommit { oid } afterCommit { oid } } } } } } }'
   ```

   Continue only when `afterCommit` is `origin/<branch>` and `beforeCommit` is in `HEAD` (`git merge-base --is-ancestor <before> HEAD`). Then make sure `git status --porcelain` is empty: commit what you need to keep first, because the next command discards uncommitted changes.
   - When `HEAD` is `<before>`, each local commit is pushed. Run `git reset --hard origin/<branch>`.
   - When `HEAD` has commits after `<before>`, keep only those commits: `git rebase --onto origin/<branch> <before>`.

5. When the event is missing or does not match, or the rebase conflicts in a way you cannot resolve, abort and escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary). Never discard a commit that you cannot place.

This sync changes only your local branch. The `publish-pull-request` tool pushes the result.

GitHub rewrote the branch onto the new base, so after the sync the branch usually holds `<base>` already. Measure the cases below again on the synced branch.

## Correct a base that GitHub did not change

When a pull request below merges, GitHub changes the base of the pull request above it. If it did not, the engine finds the wrong base after the Run and fails the attempt. When `<base>` is not the Workspace base branch, run `gh pr list --state merged --head <base> --json number,baseRefName`. When it names a pull request, that pull request merged, and its `baseRefName` is the correct base. Read your pull request with `gh pr view <n> --json baseRefName` first, then call the `restack-pull-request` tool with `pullRequest` `<n>`, `base` `<baseRefName>`, and the reason. The tool writes the comment that says what moved. List the move in your summary. From then on, `<base>` is the corrected base. Make this move one time; when the tool fails, follow the [stack rules](stack-rules/STACK-RULES.md#move-a-pull-request-with-restack-pull-request) or report `stuck`.

## Integrate the base

Integrate `<base>` when [step 1](INSTRUCTIONS.md#1-read-the-state) found one of these cases:

- The branch is behind a merged pull request. The _Stacked on_ section of Work Context names the pull request that the work item was stacked on: its number, its head branch, and its state. When that pull request merged, the section also gives its merge commit. When `git merge-base --is-ancestor <merge commit> HEAD` fails, the branch is behind it. The trigger _Pull request is behind a merged pull request_ starts a round for this case. Merge the base also when the round has nothing else to commit: the merge removes the lines of that pull request from the diff of this one. Then run the gate ([step 4](INSTRUCTIONS.md#4-local-gate-hard)), commit, and call the `publish-pull-request` tool ([step 5](INSTRUCTIONS.md#5-commit-publish-and-summarize)), which pushes the merge.
- The branch is behind its base in a stack with a missing check or a conflict. The trigger _Pull request is behind its base, in a stack with a missing check or a conflict_ starts a round for this case. Merge the base also when the round has nothing else to commit. Then run the gate, commit, and call the `publish-pull-request` tool, which pushes the merge. The engine starts the next round for the pull request above.
- The base diverged (Mergeability `dirty`).
- The branch is behind its base on a round with a failing check or a commit.

**Default — merge the base.** Merge `origin/<base>` into the PR's branch and resolve the conflicts. It grants no new authority: the merge commit is review-safe (it doesn't re-anchor in-progress review comments or drop reviewers' "viewed" state), a GitHub stack accepts it, and it disappears when the PR is squash-merged.

**A conflict with a merged pull request.** After a squash or a rebase merge, a merge of the base conflicts in two cases. When the pull request below changed one of its own lines after this branch was cut, take the line from `<base>`: it holds what that pull request became. When this branch changed a line that the pull request below wrote, keep the change of this branch.

**Linear-history repos.** If the workspace's `linearHistory` flag is set, do not merge or rebase onto the base. Only behind: skip this section. Diverged: escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary).

**Install with the `worktree-setup` tool, never by hand.** The sandbox denies writes to the package manager's store, so `pnpm install` fails inside the Run. The `worktree-setup` tool runs the Workspace's configured worktree setup — the dependency install — in this worktree, outside the sandbox. It takes no input. Call it after the sync or the merge changes a dependency manifest or a lockfile, before you run the gate. A result with `status: "failed"` names the command, its exit code, and the end of its output: the gate cannot run, so that is a real block — escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary) with those three facts.

**A `pnpm-lock.yaml` conflict is not a hand-merge.** Leave the conflict markers in place and call the `worktree-setup` tool — when the Workspace's configured install may update the lockfile, pnpm reads both sides, reconciles them against the merged `package.json` files, and writes a valid lockfile — then `git add pnpm-lock.yaml`. A configured install that refuses to update the lockfile (for example one with `--frozen-lockfile`) fails here; that failure is a real block. Never hand-edit the lockfile, and never delete-and-regenerate it; both risk a tree that no longer matches what either branch actually resolved.

If the conflicts are ones you genuinely cannot resolve, escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary) rather than guessing. Commit the merge at [step 5](INSTRUCTIONS.md#5-commit-publish-and-summarize), after the gate is green.

Never resolve a conflict by discarding a reviewer's or the base's intent you don't understand.
