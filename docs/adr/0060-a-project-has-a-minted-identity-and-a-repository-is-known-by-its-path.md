# 0060 — A Project has a minted identity, and a Repository is known by its path

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1708](https://github.com/audio-dog/cogwork/issues/1708), with the maintainer. The
  resolution comment on that ticket has the table of decisions (PM-01 to PM-39) and each fact with
  its source.
- **Builds on:** ADRs [0013](./0013-two-settings-families-with-different-scope-sets.md) (Cogwork
  mints the identity of a Scope),
  [0049](./0049-a-project-is-a-folder-with-one-or-more-repositories.md),
  [0050](./0050-a-project-can-have-a-settings-file-and-its-commands-are-offers.md),
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) and
  [0059](./0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md).
- **Amends:** ADR 0049 (it confirms the inference of that ADR, and it uses the glossary term
  **Source control provider** in place of "code host") and ADR
  [0015](./0015-one-control-store-with-engine-owned-migrations.md) (the Data folder gets one more
  place, `scratch/`). Each one has a dated note.
- **Amended by:** ADR
  [0067](./0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md)
  (2026-12-15). A Project holds no GitHub Connection: the GitHub credential is for the machine, as
  in t3code. That ADR also decides the points that this ADR left open: the layout of the worktree
  folder, the branch of each Repository, the Branch lease for more than one Repository, and the
  delete of a Scratch folder.
- **Amended by:** ADR
  [0069](./0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md)
  (2026-12-16). The ignore of a Repository is one switch for each Repository, not a list. The
  Project file and the app use the same key, and the value of the app has priority.
- **Changes:** the glossary terms **Workspace**, **Issue tracker**, **Source control provider**,
  **Workspace input**, **Private workspace overlay**, **Authoring tree**, **Data folder**,
  **Workspace selection**, **Workspace registry**, **Workspaces** and the CLI command `workspace`.
  Each entry has a dated note. The code and the glossaries on `main` keep "Workspace" until the
  build ticket that replaces it closes.
- **Amended by:** ADR
  [0071](./0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
  (2026-12-16). Cogwork keeps no scan of `.agents/`. Each Harness loads the skills, the rules and
  the subagents of the person itself, and the private overlay of a Project holds no contribution
  file.

## Context

ADR 0049 made a **Project** a folder that a person registers, with one **Repository**, many, or
none. It left these questions for a design ticket: the identity of a Project and of a Repository,
the add of a Project as the trust act, a thread with no Project, how Cogwork finds and ignores
Repositories, which Repository a Run works in, and the move of the stored Workspaces.

The facts (read in source or ran on the date of this decision; the ticket has each source):

- On `main`, `WorkspaceId` is a UUID v7 that the engine mints at `register`. The checkout path finds
  the Workspace again, and it is not the identity. A register needs the issue tracker first.
- On `main`, one Workspace is one checkout, and Cogwork reads one `owner/repository` from its
  remote. Five tables of the Control store have a `workspace` column.
- In t3code, a project has a random id. A repository in a project has no id: its key is its path.
  t3code stores the folders that a person added, reads the others from the disk, and has no file
  watcher.
- t3code refuses only the same folder a second time. It has no trust prompt for a new project.
- In t3code, a thread with no project belongs to one hidden project, and it works in its own
  scratch folder.
- In t3code, a thread in worktree mode works in a thread folder that has the layout of the project.
  A repository that is not selected is not in that folder. With no list from the caller, the server
  selects each repository when the project has 8 or fewer, and none when it has more. A scheduled
  task uses the same code as a thread of a person.

Cogwork has two systems. In the **chat**, a person drives a thread. In the **AFK system**, a Trigger
starts a Run and no person is there. Each decision below names its system.

## Decision

### Identity

- **A Project has a minted `ProjectId`** (UUID v7). The path of the Project folder finds the Project
  again. It is never the identity. `WorkspaceId` goes. (Shared.)
- **A Repository has no minted id.** In a Project its identity is its path: relative to the Project
  folder, or absolute for an **External folder**. On the host its identity is `owner/repository`,
  which Cogwork reads from the remote each time. (Shared.)
- **Cogwork stores only what a person said:** the External folders and the ignored paths. It reads
  the Repositories from the disk on demand and at an interval. It has no file watcher. (Shared.)
- A thread, a Run, a setting and a Workflow name a Project by its `ProjectId`. A thread or a Run
  with no Project has no value there. (Shared.)

### The add of a Project

- **An add needs only a folder.** The issue tracker and the GitHub Connection are set later, in the
  settings of the Project. The folder does not have to be a Repository. Cogwork refuses a folder
  that is a Project already, and a worktree folder that Cogwork made.
- **The add is the only trust act, and Cogwork asks nothing more.** After it, an agent can work in
  the folder. Each command of the settings file and each MCP server of the folder stays an offer
  (ADR 0050, ADR 0013).
- **Two Projects can hold the same Repository.** A person can add `~/sites` and also
  `~/sites/cogwork`.
- New, clone and publish each end with the same add.
- When the folder is missing, the Project stays and shows the problem. The person selects the new
  folder, and the `ProjectId` does not change.
- A rename changes the name only. A remove deletes the Project record and its threads after a
  confirmation, and it takes the Project out of each Workflow that lists it. It never deletes files.

### A thread with no Project

- **Such a thread has no `ProjectId`, and Cogwork has no hidden Project.** The thread works in a
  **Scratch folder**: `scratch/<date>-<words>-<id>` in the Data folder. (Shared.)
- "Turn into Project" registers that folder where it is. (Chat.)
- A Run with no Project works in a Scratch folder also. (AFK.)
- A thread with no Project is not available when the Data folder is inside a Repository.

### How Cogwork finds Repositories

- **Discovery copies t3code.** A Repository is: the Project folder when it has `.git`; each child
  folder that has its own Git history; and one level more inside a child that is not a Repository.
  Cogwork skips dot folders, `node_modules`, worktrees and submodules. The limit is 128.
- A submodule is not a Repository of its own. It comes with the worktree of its parent.
- **An External folder** is a Repository outside the Project folder that a person added. Cogwork
  stores it for the machine. A remove never deletes files. A `.code-workspace` file gives
  suggestions.
- **A person ignores a Repository in two places:** a switch in the settings of the Project, stored
  for the machine, and a list in the settings file, for each person. An ignored Repository is in no
  picker, gets no worktree, and starts no Run. Its files stay in the folder.

### The issue tracker and the Source control provider

- **A Project has zero or one Issue tracker.** A Project with none is for the chat only. A person
  with two trackers makes two Projects. (AFK.)
- A GitHub tracker reads the issues of each Repository of the Project that is not ignored. A Linear
  tracker binds its teams to the Project. (AFK.)
- **Pull requests come from the remote of each Repository.** The Project holds only the GitHub
  Connection. (Shared.)
- **The nearest Project owns a Work item that names a Repository** (a GitHub issue or a pull
  request). Only the Projects that observe the Repository count. A Project that holds the
  Repository in its folder is nearer than one that has it as an External folder. Then the deepest
  folder wins, and then the Project that was added first. (AFK.)
- A Work item that names no Repository belongs to the Project whose tracker gave it, or to the
  Project that the agent chose. (AFK.)
- **Workspace selection** becomes **Project selection**: each Project, or a list. (AFK.)

### Where a thread and a Run work

| System | Rule                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat   | The person chooses the mode of each thread: Local or New worktree. In Local, the thread works in the Project folder, and there is no worktree.          |
| Chat   | In New worktree, the person selects the Repositories that get a worktree, and can add one later.                                                        |
| AFK    | A Run works in a Project, not in one Repository. It makes a worktree by default. No person chooses.                                                     |
| AFK    | The Run gets a worktree for the Repository that its Work item names.                                                                                    |
| Shared | When nobody named a Repository, one default applies: each Repository when the Project has 8 or fewer, and none when it has more.                        |
| Shared | An agent adds a Repository to its thread with a Cogwork Tool (working name `thread-add-repository`). It passes the test "only Cogwork can do it".       |
| AFK    | The branch name is the same in each Repository of a thread. So one Work item can have one pull request in each Repository, and the link key finds each. |

A Repository with no commit gets no worktree. In a Project with no Repository, a thread works in the
Project folder. The concurrency limit stays on the Project.

### The agent and Projects

One Cogwork Tool, `projects`, lists and reads Projects in each Permission mode. An add, a clone, a
change and a remove need Full access outside plan mode. This is the rule of the Tools that change
preferences and MCP servers (ADR 0054).

### Where committed files are read

Where Cogwork or a Harness reads committed files of a Project, the start is the working folder of
the thread. A Repository below it adds nothing of its own. **Workspace input** becomes **Project
input**. **Private workspace overlay** becomes **Private project overlay**, in
`projects/<ProjectId>/` in the Data folder.

### The move of the stored Workspaces

Nothing is released, so there is no migration code. The rename of the tables makes the boot move the
Control store to a backup and make a new one (ADR 0015). The maintainer then adds the Projects
again, sets the tracker of each, and copies the files of the old overlay folder to the new one.

## Considered options

- **Refuse a folder that is inside a Project or around one.** Rejected by the maintainer. t3code
  permits it, and the chat needs it. The "nearest Project" rule gives each Work item one owner.
- **A minted `RepositoryId`.** Rejected. It needs one stored row for each Repository that Cogwork
  finds, and a rule for a folder that moves. The disk is the authority, and the path is enough.
- **One hidden Project for the threads with no Project,** as t3code has. Rejected. ADR 0055 says
  that a thread has zero or one Project. A hidden Project puts a special case in each reader of a
  Project.
- **A trust prompt at the add.** Rejected. t3code has none, a Harness applies its own trust rules
  (ADR 0052), and each offer stays off.
- **A list of issue trackers on one Project.** Rejected for now. Two Projects give the same result.
- **A worktree for each Repository of the Project at the start of a Run.** Rejected. Each worktree
  has a setup cost, and the Work item names the Repository in most cases.
- **A Run with the default of the chat.** Rejected by the maintainer. The chat and the AFK system
  are two systems: a person chooses the mode of a thread, and a Run makes a worktree.
- **Ignore only in the settings file,** as t3code has. Rejected. In Cogwork an ignored Repository
  starts no Run, so a person needs a switch that applies to this machine only.

## Consequences

- **Other tickets decide:**
  - [#1528](https://github.com/audio-dog/cogwork/issues/1528): if a Workflow can change the
    worktree default of a Run, and if it can name Repositories.
  - [#1530](https://github.com/audio-dog/cogwork/issues/1530): the layout of the thread folder, the
    branch of each Repository, and what a delete does to a Scratch folder.
  - [#1709](https://github.com/audio-dog/cogwork/issues/1709): the folder for new and cloned
    Projects, and the Project order.
  - [#1710](https://github.com/audio-dog/cogwork/issues/1710): the field of the settings file that
    lists ignored Repositories.
  - [#1532](https://github.com/audio-dog/cogwork/issues/1532): if Cogwork keeps its own scan of
    `.agents/`. t3code has none: it shows the skills that each Harness finds.
- **Mechanisms that go with the build:** `WorkspaceId`, the `workspace` columns, the register that
  needs a tracker, the one `owner/repository` for each registration, and the code that makes a
  `WorkspaceId` from a Workflow id for a Run with no Workspace.
- **One Work item can have more than one pull request.** Each part that reads "the pull request of
  a Work item" must read a list.
- **Not decided:** two Projects that bind the same Linear team. The Claim stops a second Run, and
  Cogwork has no rule for which Project gets the item.
- **Not verified:** the interval of the read from the disk (t3code uses 30 seconds), and if t3code
  has a tool with which an agent adds a repository to its thread.
