# Worktree commands, branches and commits

This area is about the Git work of a person around a thread. A Project can give its own commands that
make and remove worktree folders, and a person approves them. In a Project with many Repositories, a
person selects those that a worktree folder holds. The agent can move its thread from the Project folder
into a new worktree folder. A person also creates and switches branches, commits from a dialog, and
opens the folder of a thread in an editor. Two settings keep the work near the remote: one for the
default branch, and one for the start of a new worktree.

The words are those of the glossaries and of GC-07: a **Worktree folder** is the folder that Cogwork
makes for one branch name of one Project. In the UI, the words are those of t3code (SP-D21). The branch
picker itself is in GI-02, and the Git actions other than the commit are in GI-05.

## Custom worktree commands

Some Projects need more than `git worktree add`, for example a build folder for each worktree. The
Project file holds the commands, and a person decides if they run.

<!-- decisions:features GI-10 -->
<!-- decisions:end -->

## The Repositories of a worktree folder

A task in a Project with many Repositories touches only some of them. This control has no UI prototype,
so its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-11 -->
<!-- decisions:end -->

## The agent moves its thread into a new worktree

A thread that started in the Project folder can become larger than planned. The agent then moves it, and
the conversation continues in the new folder.

<!-- decisions:features GI-12 -->
<!-- decisions:end -->

## The default branch stays current

A person who starts work from an old default branch gets conflicts later.

<!-- decisions:features GI-13 -->
<!-- decisions:end -->

## The guard on a branch switch

Threads that share a folder share its branch. The guard protects the thread that works. It has no UI
prototype, so its words come from the UI of t3code (CD-04).

<!-- decisions:features GI-14 -->
<!-- decisions:end -->

## Open in an editor

A person reads or changes the files of a thread in the editor that they know.

<!-- decisions:features GI-15 -->
<!-- decisions:end -->

## A worktree that starts from the remote branch

A new worktree can start from the newest commit of the team, and not from an old local branch. The row in
Settings has a UI prototype. The switch in the picker has none, so its lines come from the UI of t3code
(CD-04).

<!-- decisions:features GI-16 -->
<!-- decisions:end -->

## Create a branch, or check out a pull request

The branch picker is also the place to make a branch and to get the branch of a pull request. The picker
has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-17 -->
<!-- decisions:end -->

## The commit dialog

A person decides which files a commit has, and what its message says. The dialog has no UI prototype, so
its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-18 -->
<!-- decisions:end -->

## A question that has no subject now

This row is a question about a form of the worktree commands that the maintainer did not choose. It
builds nothing.

<!-- decisions:rows SP-Q221 -->
<!-- decisions:end -->
