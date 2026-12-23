# The workspace of a thread, branches, Git actions and worktrees

This area decides where the agent of a thread works, and on which branch. It has the choice of the
workspace and of the branch on the home screen, and the way back into a worktree folder that exists. It
has the setup card, which shows how a new worktree folder is made. It has the Git actions of the thread
details card. It also has the page Worktrees of Settings: the place of the folders, the names of the
branches, and the cleanup.

The words are those of the glossaries and of ADR 0049 and ADR 0067. The **working folder** is the folder in
which the agent of a thread works. A **worktree folder** is the folder that Cogwork makes for one branch
name of one Project. The text of the app says "worktree".

## The workspace of a thread

A person decides for each thread if its work is apart from the Project folder. The home screen has the
control, and Settings has the first value. The menu of the control has no UI prototype, so its lines come
from the UI of t3code (CD-04).

<!-- decisions:features GI-01 -->
<!-- decisions:end -->

## The branch and the base branch

A person selects the branch on which a thread works, or the branch from which a new worktree starts. The
branch list has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-02 -->
<!-- decisions:end -->

## A second thread in a worktree folder

Work on one branch can need more than one thread. A person starts a new thread in a worktree folder that
exists.

<!-- decisions:features GI-03 -->
<!-- decisions:end -->

## The names of the branches

The settings of this part give the form of the branch name of a new worktree.

<!-- decisions:features GI-04 -->
<!-- decisions:end -->

## Commit, push and open a pull request

A person brings the work of a thread to the remote without a terminal. The Git action of the details card
has no UI prototype, so its lines come from the UI of t3code (CD-04). The section "Version Control" of
Settings has a prototype.

<!-- decisions:features GI-05 -->
<!-- decisions:end -->

## Initialize Git

A Project does not need a Repository, and a person can want one later. The button has no UI prototype, so
its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-06 -->
<!-- decisions:end -->

## The setup card

A new worktree folder can take time, and it can fail. The card shows where the setup is, and it gives the
person the next step.

<!-- decisions:features GI-07 -->
<!-- decisions:end -->

## The settings of a new worktree

The settings of this part give the place and the content of a new worktree folder.

<!-- decisions:features GI-08 -->
<!-- decisions:end -->

## The cleanup of worktree folders

Threads and Runs make many folders. The cleanup removes those that no person needs, and it reports what it
did.

<!-- decisions:features GI-09 -->
<!-- decisions:end -->

## A row that a later row replaced

This row belongs to no feature. Its words name the row that has its place.

<!-- decisions:rows SP-WT-100 -->
<!-- decisions:end -->
