# 0050 — A Project can have a settings file in its folder, and a command in it is an offer

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided in:** [#1523](https://github.com/audio-dog/cogwork/issues/1523), with the maintainer.
- **Amends:** ADR [0018](./0018-contribution-files-live-in-three-authoring-trees.md) ("The Workspace
  input has no settings file").
- **Builds on:** ADR [0006](./0006-workspace-config-trends-toward-declarative-data.md) (config is
  declarative data), ADR [0013](./0013-two-settings-families-with-different-scope-sets.md) (a
  repository offers, a person enables), and ADR
  [0049](./0049-a-project-is-a-folder-with-one-or-more-repositories.md).
- **Amended by:** ADR
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md)
  (2026-12-10). It answers the point "An agent and an offer" below: an agent cannot turn an offer
  on. An agent in Full access can save its own Project action.
- **Amended by:** ADR
  [0069](./0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md)
  (2026-12-16). It gives the name of the file, `.cogwork/settings.json`, and it says how a person
  takes each kind of offer, as in t3code. A person imports an action, and the import is a copy: a
  changed text in the file does not turn that action off. Only a custom worktree command is off
  again when its text changes.

## Context

ADR 0018 retired the `*.workspace.ts` files. Since then the committed part of a repository is only
its `.agents/` Authoring tree, and "the Workspace input has no settings file". The worktree setup
commands, the linked paths and the MCP skills are columns of the workspace record. They enter
through `register` and stay in the Control store. The reason is a trust rule: a repository that a
person cloned must not select the model that the person pays for, and must not start a process on
the machine of the person.

In t3code, a `t3.json` file in the project folder gives each person who opens the project the same
values (`.repos/t3code/docs/user/t3-json.md`, read in docs). The file holds two kinds of content:

- **Data:** the default workspace mode (local or worktree), the submodule mode, a sparse checkout
  file, the ignored repositories, an icon path.
- **Commands:** project actions (setup, dev, test), an action that runs when a worktree is made, an
  action that runs when a thread settles, and the custom worktree layout commands.

In t3code a value in Settings has priority over the file, and a person must approve the exact text
of a worktree layout command.

ADR 0049 makes a Project a folder with many Repositories. That model needs a shared place for
"ignore this Repository" and for the worktree defaults.

The maintainer gave the reason for the decision: if other people use Cogwork, they will want this
file, and the cost to add it now is much lower than the cost to add it later.

## Decision

**A Project can have one settings file in its folder, committed with the code.**

- **The file is declarative data** with a schema, as ADR 0006 requires. It is not code.
- **Data applies immediately.** A value that a person sets in the app has priority over the file.
- **A command in the file is an offer.** It is off until a person turns it on in the app. The app
  shows the exact command text. When the text changes, the command is off again. This is the rule
  that ADR 0013 gives an MCP server from a repository: the repository offers it, and the person
  enables it.
- **An agent and an offer.** [#1524](https://github.com/audio-dog/cogwork/issues/1524) decides if an
  agent can turn an offer on. In t3code an agent cannot.
- **The file cannot select a Harness or a model.** That rule of the glossary stays.
- **Only the file of the Project folder is read.** A file in a nested Repository is ignored, as in
  t3code.

These features of the feature list depend on this decision: PJ-09, GI-10, and the shared form of
PJ-08
([feature decisions](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions.md)).

## Consequences

- The sentence "the Workspace input has no settings file" is no longer the target. The glossary
  entries **Workspace input** and **Workspaces** have a dated note. They change with the build.
- `register` stays the trust act for the `.agents/` tree. The offer rule is a second, smaller trust
  act for each command.
- The file name and the schema are technical decisions. A design ticket on the map makes them, and
  decides how the file fits the Scope and Resolution model of the glossary.
- The custom worktree commands (GI-10) use the same offer rule, so they need no second approval
  design.
