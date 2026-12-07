# Stack rules

These rules apply when this Run publishes its pull request with the `publish-pull-request` tool.
They say what a stack is, how the tool reports a stack failure, and the only GitHub writes that you
can make to correct one.

## What a stack is

A **stack** is a GitHub object: one line of pull requests. The base of each pull request in the line
is the head branch of the pull request below it. An open pull request that is in no stack is a line
of one.

**Your pull request** is the pull request in this repository whose head branch is this Run's
branch. Each other pull request is a different pull request.

When the Work item is **stacked on** a pull request, the Engine cut this branch from the head branch
of that pull request. Your pull request targets that branch, and it goes on the top of the
stack, directly above that pull request. When that pull request merged, your pull request targets
the base that it merged into. When the Work item is stacked on no pull request, your pull request
targets the Workspace base branch. The tool knows the correct base and names it in each failure.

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

## How the tool reports a stack failure

On a failure the tool returns `status: "failed"`, the `step` that failed, and the `reason`. Two
failures are stack failures:

| Failure             | `step`  | `reason`                                                                           |
| ------------------- | ------- | ---------------------------------------------------------------------------------- |
| Wrong base          | `base`  | `the open pull request #<n> has base <found>, but the expected base is <expected>` |
| Refused stack entry | `stack` | `GitHub refused the stack write (<status>): <cause>`                               |

A different `base` or `stack` reason is not a failure that you can correct. For example, the pull
request below has a different head branch, it closed without a merge, it is not the top of its stack,
or your pull request is already in a different stack. Report it.

## The writes that you can make

Before a write, read the state with `gh pr view` and `gh api` (a `GET` call). Make a write only on
your pull request, and only when the read shows that it corrects the failure:

| Write                        | Command                                                                           | Use it when                                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Change the base              | `gh pr edit <n> --base '<expected>'`                                              | The tool reports a wrong base.                                                                                                            |
| Open it again                | `gh pr reopen <n>`                                                                | Your pull request is closed without a merge.                                                                                              |
| Add it to the top of a stack | `gh api -X POST repos/<owner>/<repo>/stacks/<stack>/add -F 'pull_requests[]=<n>'` | The tool reports a refused stack entry, your pull request has the correct base, and the pull request below is the top of stack `<stack>`. |

A refused stack entry with status `409` means that a different request is changing the stack. Make
no write for it: call the tool again.

## The writes that you never make

- Never merge a pull request.
- Never approve a pull request.
- Never close a pull request.
- Never delete a branch.
- Never unstack a pull request, and never use the `gh stack` extension.
- Never write to a different pull request. The pull request below yours is a different pull request.
- Never push, and never change a branch or a ref in a different way. The tool does each push.

These rules apply to each command: `gh pr`, `gh api` with REST or GraphQL, and each other tool.

## After a write

List each write in your Run summary: the command, the pull request number, and the failure that
caused it. Then call the `publish-pull-request` tool again. The tool, not your write, gives the
result.

Correct one failure one time. When the tool returns the same failure after your correction, or when
no write above corrects the failure, stop: put the step and the reason in your summary and return
your result.
