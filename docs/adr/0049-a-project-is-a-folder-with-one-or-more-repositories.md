# 0049 — A Project is a folder that holds one or more Repositories

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided in:** [#1523](https://github.com/audio-dog/cogwork/issues/1523), with the maintainer.
- **Builds on:** ADR
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md) and the
  wayfinder map [#1510](https://github.com/audio-dog/cogwork/issues/1510).
- **Changes:** the glossary term **Workspace** (`packages/contracts/GLOSSARY-work.md`). The entry has
  a dated note. The code and the glossary on `main` keep "Workspace" until the build ticket that
  replaces it closes.
- **Amended by:** ADR
  [0060](./0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md)
  (2026-12-15). It is the design ticket that this ADR names. It confirms the inference below: the
  issue tracker and the Workflow and Operation settings stay on the Project, and pull requests come
  from the remote of each Repository. Where this ADR says "code host", read **Source control
  provider**: the glossary says to avoid "code host".

## Context

A **Workspace** is one repository that a person registers with the daemon. It has a checkout path,
an issue tracker, an optional source control provider, and Workflow and Operation settings. The
glossary says to avoid the word "Project".

The chat spec takes its feature set from t3code. In t3code a **project** is a folder on one
machine. The folder can be one Git repository, a folder that holds several repositories, a
repository with external sibling repositories, or a repository with submodules. One thread reads and
edits all of them. Each repository that the person selects gets its own worktree on the branch of
the thread, and its own diff, commit and pull request (`.repos/t3code/docs/user/multi-repo-projects.md`,
read in docs).

The maintainer gave the reason. When Cogwork started, most Harnesses worked on one repository or one
folder at a time. A folder that can hold several repositories is now the usual model, and t3code
has it. A person can still have one folder or one repository.

Two shapes were possible:

- **One thread, many Workspaces.** A Workspace stays one repository, and a thread selects more than
  one. The glossary stays correct. Cogwork does not find the repositories in a folder.
- **One Project, many repositories.** A person registers a folder, and Cogwork finds the
  repositories in it. The meaning of the registered thing changes.

The agent recommended the first. The maintainer chose the second: Cogwork must match the model that
the Harnesses and t3code have, and must change its documents and glossaries to match.

## Decision

**Cogwork takes the t3code model.**

- A **Project** is a folder that a person registers with the daemon. It holds one Repository, many
  Repositories, or none. **Project** replaces **Workspace**.
- A **Repository** is one Git repository in a Project. It becomes a glossary term.
- One thread can read and edit each Repository of its Project. A thread with a worktree gets one
  worktree for each Repository that the person selects.
- Diffs, Git actions and pull requests work on one Repository at a time.
- A Project with one Repository stays possible and stays the simple case.

These features of the feature list depend on this decision: PJ-05, GI-11, DI-10, and the Repository
picker of DI-01 and GI-05
([feature decisions](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions.md)).

## Consequences

- **The identity changes.** `WorkspaceId` names one repository today. The Project model needs an
  identity for the Project and one for each Repository in it. Nothing is released, so the change
  needs no migration code.
- **Inference, to confirm in the design ticket:** the issue tracker and the Workflow and Operation
  settings stay on the Project. The code host (`owner/repository`) comes from the remote of each
  Repository.
- **Registration stays the trust act,** now for a folder.
- **"Workspace" is free of a second meaning.** TanStack AI uses "Workspace definition" for a
  different thing.
- **The glossaries and `docs/agents/product.md` change with the build.** Each place that says
  Workspace changes to Project in the pull request that changes the code.
- A design ticket on the map decides registration, discovery of Repositories, ignored Repositories,
  and the move of the stored Workspaces.
