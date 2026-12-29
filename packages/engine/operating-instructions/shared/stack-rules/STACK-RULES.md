# Stack rules

These rules apply when this Run has the stack Tools: `stack-state`, `publish-pull-request`,
`restack-pull-request`, and `verify-publication`. They say what a stack is, how you read it, how you
choose the base, and the writes that you can make. ADR 0045 is their source.

The Engine gives you facts and Tools. You decide where your pull request goes. The Tools act, and
GitHub is the authority for the position of each pull request.

## What a stack is

A **stack** is a GitHub object: one line of pull requests. The base of each pull request in the line
is the head branch of the pull request below it. An open pull request that is in no stack is a line
of one.

**Your pull request** is the pull request in this repository whose head branch is this Run's
branch. The **connected account** is the GitHub account of the Run's GitHub Connection. A pull
request that a different account opened is **another person's pull request**.

The Engine cut this branch from a default start point: the head branch of the top that it found at
the Claim, or the Workspace base branch. The start point is a hint, not a decision. The stack can
change after the Claim. Read the stack with `stack-state` before you publish.

## Read the stack with `stack-state`

Call the `stack-state` tool when you need the facts of the stack, for example before you publish. The
tool writes nothing and decides nothing. It returns:

- `blockers`: each open blocker of the Work item, and the number of its open pull request, or `null`.
- `stacks`: each stack that holds one of those pull requests. `stack` is the number of the GitHub
  stack, or `null` for a pull request that is in no stack. `pullRequests` lists the pull requests in
  order from the bottom, each with its `number`, `headBranch`, `baseBranch`, and `author`.
  `byConnectedAccount` is `true` when the connected account opened it. `sameRepository` is `false`
  when its head branch is in a fork. Each stack also has its `top`, its `base`, and
  `branchBehindTop`: the number of commits that this Run's branch is behind the head branch of the
  top.
- `workspaceBaseBranch`: the Workspace base branch. A Work item with no open blockers has no stacks.
- `branch`: this Run's branch, and `cutFrom`: the branch that the Engine cut it from, and the commit.
  The commit is `null` when that branch is no longer on the remote.
- `requestBudget`: the number of GitHub requests that remain, and the time of the reset.

When a read fails, the tool returns `status: "failed"` and the `reason`.

## Choose the base

The base of your pull request comes from `stack-state`. Never use a base branch that `stack-state`
does not name. In these rules, `<base>` is the base of your pull request. Before your pull request
opens, choose `<base>` with the table below. When it is open, the table tells if its base is still
correct.

| `stack-state` shows | `<base>`                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------- |
| No stacks           | `workspaceBaseBranch`                                                                        |
| One stack           | The `headBranch` of its `top`                                                                |
| Two stacks          | The `headBranch` of the top of the joined line, after you [join the lines](#join-two-stacks) |

Run `git fetch origin <base>` before you use `origin/<base>`.

When `branchBehindTop` of your stack is more than zero, the top moved after the Engine cut this
branch. Merge `origin/<base>` into your branch and resolve the conflicts before you run the gate.

## Publish with `publish-pull-request`

The tool is the normal push path. It pushes this branch, then opens or updates its pull request on
the base, and places it in the stack of the pull request below. Its input:

- `title` and `body`: required when the tool opens a pull request.
- `base`: optional. When you do not name one, the tool takes the top of the one stack of the
  blockers, or else the Workspace base branch. Name the base that you chose.
- `force`: optional. `force: true` pushes with a lease. The lease refuses the push when the remote
  branch has a commit that this branch never held or that the last fetch did not see. The tool never
  force pushes the Workspace base branch.

The tool refuses another person's pull request, and a pull request that is already in a different
stack, and changes nothing. Move such a pull request with `restack-pull-request`. It returns a value,
also on a failure:

- `status: "published"` gives the pull request `number`, `url`, `base`, `stack`, and `created`.
- `status: "failed"` gives the `step` that failed, the `reason`, and the steps that it `reached`.
- `status: "rate-limited"` gives the `step`, the `reason`, and the time `retryAt`.

| `step`   | What to do                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `input`  | Correct the title or the body, and call the tool again.                                                                                           |
| `base`   | Read `stack-state` again, choose the base again, and call the tool again with that base.                                                          |
| `stack`  | A `409` status means that a different request changes the stack: call the tool again. For a different reason, read `stack-state` again.           |
| `push`   | Run `git fetch origin <branch>`. Merge the new remote commits into your branch. When you judge that a force push is necessary, use `force: true`. |
| `author` | Another person's pull request is in the way. Follow [Another person's pull request](#another-persons-pull-request).                               |

For a different step, put the step and the reason in your summary and return your result.

For a `rate-limited` result, do not wait for the reset. Put the step, the reason, and `retryAt` in
your summary, and return your result.

Correct one failure one time. When the tool returns the same failure after your correction, stop: put
the step and the reason in your summary and return your result.

## Move a pull request with `restack-pull-request`

The tool moves one open pull request of the connected account, and its **line**: the open pull
requests above it, each with the head branch of the one below as its base. It changes the base of the
pull request to the base that you name, and places the line on the top of the stack of the pull
request below, in the same order. It takes the Branch lease of each branch of the line while it acts.
It writes a comment on each pull request that it moves, with your `reason`. Its input is
`pullRequest`, `base`, and `reason`.

When the pull request is in a stack, name the bottom pull request of that stack. GitHub does not change
the base of a pull request in a stack, and it takes a pull request out of a stack only when it
unstacks the whole stack. So the tool unstacks that stack, changes the base, and adds the line again
on the new top.

The tool refuses, and changes nothing, for another person's pull request, a line or a base whose line
holds another person's pull request, a pull request that is not the bottom of its stack, a base in the
line itself, and a branch that is the base of two open pull requests.

When the tool fails at step `unstack` with a `409` status, a different request changes the stack:
call the tool again. When it fails after it unstacks, the line is out of every stack. Call the tool
again with the same input: it finishes the line from what GitHub shows. When it fails at step
`comment` or `record`, the line is in place: put the pull requests that have no comment in your
summary.

You can move your pull request at any time, also after review has started.

## Join two stacks

When the pull requests of the blockers are in two lines, you can join the lines into one with
`restack-pull-request`:

1. Read `stack-state`. Each pull request in the two lines must have `byConnectedAccount: true` and
   `sameRepository: true`. When one pull request does not, do not join. Follow
   [Another person's pull request](#another-persons-pull-request).
2. Choose the lower line and the upper line. The lower line stays in place.
3. Call `restack-pull-request` for the bottom pull request of the upper line. Its base is the
   `headBranch` of the top of the lower line. The tool moves the whole upper line.
4. Read `stack-state` again. Then choose the base of your pull request.

Never unstack from the shell.

A moved pull request can conflict with its new base. Do not change its branch in this Run: its own
follow-up Run integrates the base.

## Push from the shell

The shell is the fallback when the stack Tools cannot do what is necessary. On a Harness that does not
enforce the Operation's command rules, the worktree has no push URL, and a push from the shell fails.
Then the tool is the only push path: put the failure in your summary and return your result.

- When a rule denies the push, use `publish-pull-request`. With `force: true` it does the force push
  with a lease. Do not report `stuck` for a denied push before the tool refused it too.
- Push only this Run's branch. The Run holds the Branch lease of this branch, and of no other branch.
- A plain push: `git push origin <branch>`.
- A force push always has a lease: `git push --force-with-lease=<branch>:<commit> origin <branch>`.
  `<commit>` is the commit of `origin/<branch>` that you read last. Never use `--force`, `-f`, or a
  `+` refspec.
- Never push to `main`, to the Workspace base branch, or to the branch of another person's pull
  request. Never delete a branch with a push.

After a push from the shell, call `publish-pull-request`. The tool places the pull request and writes
the record of what was done.

## Write a comment when you move your pull request

When you change the base of your pull request or force push it, and the pull request was open before
this Run, write a comment on it that says what moved and why. `restack-pull-request` writes this
comment for you. For a different move, use `gh pr comment <n> --body '<comment>'`. Put
`<!-- cogwork:agent-note -->` in the comment.

## Another person's pull request

Never write to another person's pull request: no push, no base change, no comment, and no stack write.
A write to it is a separate session that a person does. You can publish your pull request on top of
another person's pull request.

When another person's pull request is in the way, stop and report `stuck`. Your summary is the note to
the person who owns the Workspace: name the pull request, its author, and the write that a person must
make.

## The writes that you never make

- Never merge a pull request.
- Never approve a pull request.
- Never close a pull request, and never open again a pull request that closed without a merge.
- Never delete a branch.
- Never use the `gh stack` extension.
- Never unstack a pull request.

These rules apply to each command: `git`, `gh pr`, `gh api` with REST or GraphQL, and each other tool.

## Before you end

Call `verify-publication`. It returns `published` when the Work item has an open pull request in a
stack that holds the open pull requests of its blockers, above each of them. It returns
`unpublished` with the reason when it does not. Correct an `unpublished` result one time, then call
the tool again. When the result is still `unpublished`, put the reason in your summary.

List each write in your Run summary: each push, each base change, each stack write, and each comment,
with the pull request number and the reason.
