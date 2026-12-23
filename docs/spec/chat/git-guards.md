# Guards for Git, and the state of the remote

This area holds what keeps a branch and its folder correct while a person and agents work on it. A
person pulls a branch that is behind, and Cogwork asks before an action on the default branch. The
thread shows when its folder moved to a different branch, and the agent gets the task to resolve the
conflicts of a pull request. A worktree folder that cleanup removed comes back. The last two parts are
reads: the agent looks at its worktree, and the daemon fetches the state of the remote at an interval.
The commit dialog, the branch picker and the cleanup itself are in the other files of the Git areas.

## Pull

A pull brings the commits of the remote into the folder of the thread.

<!-- decisions:features GI-19 -->
<!-- decisions:end -->

## The default branch

The question stops a push to the default branch that a person did not intend.

<!-- decisions:features GI-20 -->
<!-- decisions:end -->

## The branch changed

Threads in Local mode share one folder. The banner tells the person that the folder moved to a different branch.

<!-- decisions:features GI-21 -->
<!-- decisions:end -->

## Conflicts of a pull request

The button gives the agent the task to resolve the conflicts of a linked pull request.

<!-- decisions:features GI-22 -->
<!-- decisions:end -->

## A worktree folder that comes back

Cleanup removes a folder and keeps its branch, so a person can continue an old thread.

<!-- decisions:features GI-23 -->
<!-- decisions:end -->

## The agent reads its worktree

The agent looks at its folder and at the branches with the tools that it has.

<!-- decisions:features GI-24 -->
<!-- decisions:end -->

## The interval of the Git fetch

The setting is on the page Source control & issues. It keeps the state of the remote branch current while a thread is open.

<!-- decisions:features GI-25 -->
<!-- decisions:end -->
