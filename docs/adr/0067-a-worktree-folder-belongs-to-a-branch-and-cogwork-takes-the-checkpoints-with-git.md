# 0067 — A worktree folder belongs to a branch, and Cogwork takes the checkpoints with Git

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1530](https://github.com/audio-dog/cogwork/issues/1530), with the maintainer. The
  resolution comment on that ticket has the table of decisions (GC-01 to GC-74) and each fact with
  its source.
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0049](./0049-a-project-is-a-folder-with-one-or-more-repositories.md),
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md),
  [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md),
  [0059](./0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md) and
  [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md).
- **Amends:** ADR [0015](./0015-one-control-store-with-engine-owned-migrations.md) (the Data folder
  gets `worktrees/`), ADR
  [0045](./0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md) (the key of the
  Branch lease), ADR
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md) and ADR
  [0060](./0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) (the
  GitHub credential is for the machine), ADR
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) (a chat
  thread takes no Branch lease), and engine ADR
  [0002](../../packages/engine/docs/adr/0002-diverged-worktree-branches-rebase-then-hand-off.md)
  (Cogwork does not change a worktree that exists). Each one has a dated note.
- **Amended by:** ADR
  [0069](./0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md)
  (2026-12-16). A Project overrides the cleanup rules in the app only, not in the Project file. The
  Project file holds the default mode, the submodule mode, the sparse pattern file and the custom
  worktree commands. The linked paths go.
- **Changes:** the glossary terms **Worktree manager**, **Branch lease**, **Branch divergence**,
  **File-diff feed**, **Connection** and **Data folder**. Each entry has a dated note. The mechanism
  stays on `main` until the build ticket that replaces it closes.
- **Not verified:** the time of a checkpoint in a large Repository, the rewind of the conversation
  on each Harness, and a move of a thread in the middle of a turn.
  [#1741](https://github.com/audio-dog/cogwork/issues/1741) runs them before the build depends on
  them.
- **Amended by:** engine ADR
  [0018](../../packages/engine/docs/adr/0018-start-over-deletes-what-cogwork-knows-about-a-work-item.md),
  in its amendment of 2026-12-16. **Start over** stays, and it is the one command that deletes a
  branch: for one Work item it closes the pull request and deletes the local and the remote branch
  in each Repository, after a preview that names each one. A delete of a thread and the cleanup
  still delete no branch. The push of the Engine after a Run goes, but `pushBranchIfAhead` and
  `pullRequestReadiness` stay, because the `publish-pull-request` Tool uses them.

## Context

On `main`, the **Worktree manager** makes one worktree for a branch, in `<checkout>.worktrees/`. The
implement Run of an issue and the follow-up Run of its pull request use that worktree, and the
**Branch lease** lets one Run at a time work on the branch. The Engine brings the worktree up to
date before a Run, pushes after it, and streams a diff against the base commit of the Run. Only a
Trigger starts work, so no person is in the worktree.

The rework adds the chat. A person chooses Local or New worktree for each thread (ADR 0060). A Run
always has its own thread, and a person can continue that thread after the Run ends (ADR 0055). A
Project can hold many Repositories (ADR 0049). Earlier decisions left these points to this ticket:
how a thread relates to a worktree and a branch, if a chat thread takes the Branch lease, where the
agent works when Cogwork cannot make the worktree, what a delete does, and how checkpoints, the
rewind, the Git actions and pull requests work.

Git permits a branch in only one worktree of a Repository at a time.

The reference is t3code (read in source at `61ee644f`). A thread record holds a branch and a
worktree path, and more than one thread can hold the same path. It has no lock on a branch: it only
refuses a branch switch while a thread works in the checkout. It takes a checkpoint of the files at
each turn as a commit on a hidden ref of the same repository. Its cleanup never deletes a branch.
This is a **borrow**.

Read in source and in docs: no Harness has a file restore that records the changes of shell
commands. Claude tracks only its edit tools, Codex has no file restore, and the Cursor SDK has no
rewind. The `snapshots()` plugin of `@tanstack/ai-harness` records a step after a tool phase of the
chat engine, and an external Harness adapter has no such phase (inference, not run).

## Decision

### A thread has one working folder

The **working folder** of a thread is one of three kinds: the Project folder (Local mode), a
**Scratch folder** (a thread with no Project), or a **worktree folder**. (Shared.)

A worktree folder is for one branch name in one Project. It has the layout of the Project, and it
holds one worktree for each selected Repository, each on that branch name. The layout copies
t3code: when the Project folder is a Repository, the worktree folder is its worktree; when it is
not, the files outside Repositories are links to the Project folder, and a Repository that is not
selected is not in the folder.

**The worktree folder belongs to the branch, not to one thread.** Any number of threads point at
it: a chat thread in New worktree mode, "New thread on (branch)", a thread that starts on a pull
request, and the thread of each Run for the Work item of that branch. One module makes and removes
worktree folders for the chat and for the AFK system. Only the chooser is different: the person in
the chat, and the Engine for a Run.

- A worktree folder is in the Data folder by default, in `worktrees/`. A setting gives a different
  location.
- The Control store has one record for each worktree folder. Git and the disk are the authority for
  its existence. **Name the authority; derive the rest.**
- Cogwork makes the folder at the first message of a chat thread, and at the start of a Run. It
  fetches first and starts from the remote base branch by default.
- **Cogwork does not change a worktree folder that exists.** It does no fast-forward and no rebase,
  and it keeps no record of a Git operation in progress. The Work context tells the agent of a Run
  the state of the branch, and the agent corrects it with `git`.
- When Cogwork cannot make the worktree, it never selects a different folder by itself. The thread
  keeps a card with Retry and "Work locally", and no turn starts before the person selects one.
  **Explicit over ambient.**

### The chat takes no Branch lease

The Branch lease stays an AFK rule: it keeps two Runs apart. A chat thread does not take it and
does not wait for it. A Run and a chat turn can work in one worktree folder at the same time, and
Cogwork blocks neither. Each thread on the folder shows the other thread that works there, and
Cogwork tells each agent at the start of its turn.

- The key of a lease is one Repository and one branch name. A Run holds a lease for each Repository
  of its worktree folder, also while it waits for a person.
- A stack Tool takes the lease of each branch that it changes, for the time of the call, also in a
  chat thread. When a Run holds the lease, the call in a chat thread fails and names the Run.
- Cogwork refuses its own branch switch in a folder while a turn runs in a thread on that folder.

### Delete and cleanup

- Delete of a thread works as in t3code. For the last thread of a worktree folder, a prompt asks
  "Delete the worktree too?". A setting removes a safe folder with no prompt. A Scratch folder
  stays on the disk.
- Worktree cleanup is on by default, with two rules: the pull request is merged or closed, and
  inactive for 30 days. Each rule and each number is a setting. The two default rules apply to
  worktree folders only; the rules for Scratch folders are off by default.
- A folder with changes that are not committed stays. A folder with an active turn, Run or terminal
  stays. Cogwork removes a shared folder only when the rule is true for each thread that points at
  it.
- **Cogwork never deletes a branch,** local or remote, at a delete or in cleanup. So the next turn
  of a thread makes a removed folder again from its local branch, and a person can continue the
  thread of a Run after cleanup.

### Checkpoints

**Cogwork takes each checkpoint itself, with Git, in the same way for each Harness.** A checkpoint
is a commit on a hidden ref in the Repository, `refs/cogwork/checkpoints/…`. The capture uses a
temporary index, so it does not change the index, `HEAD`, the branch or the stash. It holds
untracked files and no ignored files.

- Cogwork takes a checkpoint before the first turn of a thread in a folder and at the end of each
  turn, in the chat and in a Run. Each Repository of the working folder gets one. A folder that is
  not a Repository gets none.
- A checkpoint that fails or that is too slow never blocks a turn.
- The turn diff is the difference of two checkpoints. Cogwork stores the list of files and the line
  counts with the turn, and it makes the diff text on demand. In a shared folder a turn diff can
  hold the changes of a different thread, and the turn says so.
- Cleanup removes the checkpoints of a deleted thread, and keeps those that a fork needs.

Proves: MA-906

### Rewind

- A rewind changes the conversation first, then the files. The Session of the Harness uses the call
  of the Harness when its adapter declares one. If not, Cogwork starts a new Session with a
  portable handoff (ADR 0051). Cogwork does not read the private store of the Cursor SDK.
- "Revert files too" is available only for a thread in a worktree folder that no other thread
  shares, with the two exceptions of t3code: an idle side chat that changed no file, and a Subagent
  thread that ended. It is never available in Local mode.
- A restore changes only the files and the index. The branch does not move, so commits and pushes
  stay. There is no redo.
- A person can rewind the thread of a Run after the Run ended. The Run record does not change.

### Git actions, the GitHub credential and pull requests

- The daemon runs `git` as the person for the Git actions of a thread, through one Git module. An
  agent uses `git` and `gh` in its shell; Cogwork has no Tool for a commit, a diff, a rewind or the
  state of a worktree.
- **The GitHub credential is for the machine, as in t3code.** For each GitHub host, Cogwork uses a
  token that the person saved in Settings, then a token in the environment of the daemon, then the
  token of `gh` for the account that the person picked or for the active account. A Project selects
  no GitHub Connection.
- A link from a thread to a pull request is a record. A person, the `thread-link` Tool or a Git
  action makes it, and Cogwork makes it when the branch of the folder has an open pull request.
  GitHub is the authority for the state.
- One module reads the state of pull requests for the links, the status, the watch and the
  Triggers, with one request budget.
- A watch of a pull request is a chat feature and makes no Run. When a Workflow matches the same
  pull request, the two act, and Cogwork tells the person when the watch is turned on.
- A Work item has a list of pull requests, with one for each Repository at most.

### Terms

- **Working folder**: the folder in which the agent of a thread works.
- **Worktree folder**: the folder that Cogwork makes for one branch name of one Project, with one
  worktree for each selected Repository. _Avoid_: thread folder, task folder, checkout.
- **Checkpoint**: the copy of the files of a working folder that Cogwork saves at a turn, as a
  commit on a hidden ref of each Repository.

## Considered options

- **One worktree folder for each thread.** Rejected. Git permits a branch in one worktree only, so
  a second thread could not work on the branch, and a person could continue the work of a Run only
  in the thread of that Run.
- **A separate worktree module for the chat and for the AFK system.** Rejected. The thread of a Run
  stays and becomes a thread that a person drives, so the two would manage the same folder.
- **A chat thread takes the Branch lease, or a Run waits for a chat turn.** Rejected by the
  maintainer. A chat turn can wait for a person with no time limit, so the Run would wait with no
  time limit. Cogwork holds a Run back only when no agent can do the step (ADR 0059). The hold of a
  Work item by a chat thread is a later feature.
- **A turn that starts in the Project folder, or in a new Scratch folder, when the worktree cannot
  be made.** Rejected. In the Project folder the agent changes the checkout of the person, on the
  branch that is there at that moment.
- **The checkpoint of each Harness.** Rejected. None records the changes of shell commands, the
  three differ, and a checkpoint of one Harness is lost when the Harness of a thread changes (ADR
  0051).
- **The `snapshots()` plugin of `@tanstack/ai-harness`, with its repository in the Data folder.**
  Not taken. It records nothing for an external Harness (inference), and a second repository copies
  each object of a large Repository for each thread.
- **A sharper rule for "Revert files too":** no other thread had a turn in the folder after the
  checkpoint. Rejected by the maintainer: the rule of t3code stays.
- **A cleanup that is off by default, as in t3code.** Rejected by the maintainer. Runs make folders
  when no person is there.
- **A GitHub Connection for each Project, with a warning when its account is not the account of
  `gh`.** Rejected by the maintainer: the system of t3code is simpler.
- **GitHub access only from `gh`.** Not taken: the maintainer chose the system of t3code. This
  option makes Cogwork and the shell one account in each case.

## Consequences

- **Two agents can change the same files at the same time.** A Run and a chat turn in one worktree
  folder are not kept apart, and one agent can commit the incomplete changes of the other. The
  maintainer accepted this. The threads show it.
- **A watch and a Workflow on one pull request do the same work two times,** at the same moment.
  Cogwork tells the person when the watch is turned on.
- **The thread of a Run often has no "Revert files too".** The implement Run and the follow-up Run
  of one Work item share a folder, so each thread blocks the file restore of the other until a
  person deletes one.
- **Cogwork writes hidden refs in the Repository of the person.** A `git push --mirror` sends them.
  They hold untracked files that the person did not commit.
- **A Scratch thread has no checkpoint,** so it has no diff pane and no file restore.
- **Cogwork and the shell of the agent can be different GitHub accounts,** when the person saved a
  token or picked an account. Cogwork shows no warning. The stack Tools refuse a pull request that
  the account of Cogwork did not open.
- **A worktree folder is in the Data folder.** The stable build and the rework build stay apart,
  because each has its own Data folder.
- **The local branches of removed worktree folders stay in the Repository** until a person deletes
  them.
- **Deletion is part of the build:** the sync of a worktree before a Run with its record of an
  operation in progress, the push of the Engine, the File-diff feed, the maintenance that removes
  idle worktrees, the rule that holds a Run back for a setup that is not declared, and each reader
  that assumes one pull request for a Work item.
  [#1532](https://github.com/audio-dog/cogwork/issues/1532) has the list.
