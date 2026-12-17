# 0069 — A person imports an action of the Project file and turns on its worktree commands

- **Status:** accepted
- **Date:** 2026-12-16
- **Decided in:** [#1710](https://github.com/audio-dog/cogwork/issues/1710), with the maintainer. The
  resolution comment on that ticket has the table of decisions (PF-01 to PF-19).
- **Amends:** ADR [0050](./0050-a-project-can-have-a-settings-file-and-its-commands-are-offers.md)
  (how a person takes an offer), ADR
  [0060](./0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) (the form
  of the ignore of a Repository), ADR
  [0062](./0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md) (Project
  actions are a setting), and ADR
  [0067](./0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md)
  (where a Project overrides the cleanup rules). Each one has a dated note.
- **Builds on:** ADR [0006](./0006-workspace-config-trends-toward-declarative-data.md), ADR
  [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md) (Worktree setup
  runs as the person), ADR
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md)
  (an agent cannot take an offer), and ADR
  [0059](./0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md)
  (a Work item that waits has an owner and a reason).
- **Amended on 2026-12-17** by [the resolution of the prototype ticket](https://github.com/audio-dog/cogwork/issues/1738#issuecomment-7820668432),
  with the maintainer. The Project file is `.cogwork/settings.jsonc`, not `.cogwork/settings.json`
  (PF-01). The file is in Git, so its `$schema` key cannot be a path on one machine, and in a
  `.json` file an editor then shows an error for a comment.
- **Changes:** the glossary terms **Project file**, **Offer**, **Project action** and **Custom
  worktree command** are new. **Settings file** names the Project file. **Worktree setup** and
  **Workspace input** get a dated note.
- **System:** shared. The Settings pages and the prompt are chat only. The wait of a Work item is
  AFK.
- **Not verified:** nothing ran. A prototype ticket on the map holds the watch on the Project file,
  a setting key that holds a path, and a comment in a `.json` file in an editor.

## Context

ADR 0050 gave a Project one settings file in its folder, and it made each command of the file an
offer: off until a person turns it on, and off again when its text changes. It left the name, the
schema and the place of the "on" state to a design ticket. ADR 0062 then gave the file its form (a
flat object of setting keys, in JSON with comments) and its place in the order of the sources. It
also said that the "on" state cannot be in a Settings file, because an agent can edit that file.

**t3code** (read in source, commit `61ee644f16f3`) has two mechanisms, not one.

- **It reads `t3.json` from the project folder on the disk,** at each use. It does not read the copy
  in the worktree of a thread. One exception: Git reads the sparse pattern file from the branch that
  it checks out.
- **An action of the file does nothing by itself.** A person imports it from a menu in Settings. The
  import copies the full action into the settings of the person. There is no approval, no hash, and
  no link to the file afterwards.
- **The two worktree layout commands have an approval.** A database row holds the project, the
  command (`create` or `remove`) and a SHA-256 of the exact text. A changed text has no approval.
  The comment in the source says: "only a person may give one: nothing an agent can call imports
  this".
- **Nothing shows after a pull.** A prompt shows the layout commands when a person starts a worktree
  thread. A `create` command without an approval stops the worktree of a scheduled task (read in
  docs). A `remove` command without an approval is left out, and t3code removes the worktrees
  itself.
- **One field that is not valid drops the full file.**

**Other tools** (read in docs and in source). VS Code, Zed and Claude Code trust the full folder one
time, by its path. direnv, the hooks of Codex and the flake settings of Nix bind the approval to the
content, keep it outside the repository, and remove it when the content changes.

**Cogwork on `main`** (read in source). The Workspace record holds `linkPaths` (a symbolic link from
the checkout into each worktree, usually for `.env`) and `setup` (a list of commands).

An agent below Full access can edit a file in the Project folder. In the mode Auto-accept edits, the
Harness asks no question for that edit.

## Decision

### The file

The **Project file** is `.cogwork/settings.json` in the Project folder. It is the Settings file of
the Project input Scope.

- **Cogwork reads only the file of the Project folder.** The copy in a worktree folder has no
  effect. A change on a branch applies when that branch is in the Project folder. The sparse pattern
  file is the one exception, as in t3code.
- **The file has no form of its own and no version.** Its keys are the Setting definitions that
  name the Project input Scope. A `$schema` key is permitted and ignored.
- **The daemon never writes the file.** People and agents edit it as code.
- **A Project whose `.cogwork` folder is the Data folder has no Project file.** This is the case
  when a person adds the home folder as a Project.

### What the file can hold

A Setting definition names the Project input Scope only when four things are true:

1. The setting is about the code and about how the team works on it. It is not the taste of one
   person and not a fact of one machine.
2. It selects no Harness and no model, and it causes no spending.
3. It gives an agent no more permission. The default Permission mode is thus not in the file.
4. It removes no data. The cleanup override of a Project is thus in the app only.

The first build has the fields of `t3.json`. The key names are working names: the table of Setting
definitions fixes them at the build.

| Working key                                        | Value                                    | How it applies              |
| -------------------------------------------------- | ---------------------------------------- | --------------------------- |
| `worktree.defaultMode`                             | Local or New worktree                    | Data: immediately           |
| `worktree.submodules`                              | recursive, top level, or none            | Data: immediately           |
| `worktree.sparsePatternsFile`                      | A path in the Repository                 | Data: immediately           |
| One key for each Repository, with its path         | The Repository is ignored                | Data: immediately           |
| `project.iconPath`                                 | A path in the Project folder             | Data: immediately           |
| `project.actions`                                  | The list of actions that the file offers | An offer: a person imports  |
| `worktree.layout.create`, `worktree.layout.remove` | A shell command                          | An offer: a person turns on |

- **The ignore of a Repository is one switch for each Repository.** The key holds the path of the
  Repository, relative to the Project folder. The file and the app use the same key, and the value
  of the app has priority. A list would not work: the list of the app would replace the full list
  of the file.
- **The linked paths go.** A setup action does that work, as in t3code.
- **The icon of a Project** is the icon that the person set in the app, then the icon path of the
  file, then an icon that Cogwork finds.

### A Project action is a setting, and the file offers actions

A **Project action** is a named shell command. The actions of a person are one setting, a list. It
has a value for the machine and a value for one Project, and the list of the Project replaces the
list of the machine. An action has the fields of t3code: a name, a command, an icon, the automatic
starts (when a worktree folder is made, when a thread settles), and a preview URL. Worktree setup is
an action that starts when a worktree folder is made.

The same key in the Project file is the list of actions that the file **offers**.

- **An action of the file never runs because the file holds it.**
- **A person imports an action** from a menu in Settings. The import copies the full action into the
  list of the person for that Project.
- **The copy has no link to the file.** A pull changes no action of the person, and it turns no
  action off. When the file later holds an action that the person does not have, the menu shows it.
- **An agent in Full access can add an action** to the list of the person with the `settings` Tool
  (ADR 0054). That action is the agent's own. An import is an act of a person.

### A custom worktree command is on only for its exact text

The two **custom worktree commands**, `create` and `remove`, make and remove a worktree folder in
place of the layout of Cogwork. Only the Project file can hold them.

- **Each command is off until a person turns it on.** The app shows the exact text.
- **The "on" state is for that text.** When the text in the file changes, the command is off.
- **The "on" state is a row in the Control store:** the `ProjectId`, the command, and a SHA-256 of
  the text. A remove of the Project removes its rows.
- **Only the app window writes that row.** There is no Tool and no CLI command for it, so an agent
  cannot turn a command on.
- **A command that is off does not run.** Without `create`, Cogwork makes no worktree folder for
  that Project. Without `remove`, Cogwork removes the worktrees itself, as it does for a Project
  that has no such command.

A setup action and a custom worktree command do not run when an agent below Full access causes the
worktree (ADR 0052). The limits copy t3code: 50 actions, 4,096 characters for a command, 512 for a
path, 1 MiB for the file, and 10 minutes for `create`. A command gets the environment variables of
t3code, with the prefix `COGWORK_`.

### What a person sees

- **Data applies with no notice.** The row in Settings shows "Project file" as the source.
- **Actions:** the import menu in Settings.
- **Custom worktree commands:** a prompt shows the text when the person starts a worktree thread
  that needs a command that is off. Settings has a section for the two commands.

### A Run with no person

- **The setup action.** The Run uses the action of the person. When the person has none, no setup
  runs, and the agent installs by itself in Full access.
- **A `create` command that is off.** Cogwork cannot make the worktree folder. The Work item waits,
  its owner is the person, and the reason names the command. It shows in "Needs you", and it
  continues when the person turns the command on. This is the one case where this file holds a Run
  back. A `remove` command that is off holds no Run back.

### A value or a file that is not valid

The rules of ADR 0062 apply. A key that the table does not have, or a value that fails its schema,
is ignored, and the next source applies. A file that does not parse changes no value. A key that the
file cannot hold, such as a model, is ignored also, and Settings shows it.

### What goes

The fields `linkPaths` and `setup` of the Workspace record, with the columns `worktree_link_paths`
and `worktree_setup`.

## Considered options

- **A file at the root of the Project folder,** such as `cogwork.json`, as `t3.json`. Rejected. The
  machine file is `settings.json` in `.cogwork`, and the Project file has the same form. A
  dot-folder is the more common place in other tools, and it also holds the sparse pattern file.
- **Each command is an offer that stays linked to the text of the file,** as ADR 0050 said. The
  agent recommended this first. The maintainer rejected it: Cogwork copies t3code. With a link, a
  pull can turn off the setup action of a Run that has no person.
- **The linked paths as data in the file.** The agent recommended this. The maintainer rejected it:
  t3code has no such field.
- **One "on" state for the worktree commands of a Project,** which a changed text does not remove.
  Rejected. No Run would wait after the first time, but it is not the rule of t3code or of ADR 0050.
- **The standard layout when the `create` command is off.** Rejected. A Project has a custom
  command because the standard layout is wrong for it.
- **The cleanup override in the file.** Rejected. A pull must not delete worktree folders.
- **A list of ignored Repositories,** as in t3code. Rejected. Nothing merges across sources.
- **The "on" state in a Settings file.** Rejected in ADR 0062: an agent can edit that file.

## Consequences

- A change that the team makes to an action reaches a person only after a new import.
- The "on" state of a custom worktree command is for its text. The usual text is the path of a
  script, and the content of that script can change with no new question.
- An agent in Full access can write to the Control store, as the person can (ADR 0052). The rule
  "an agent cannot turn a command on" means that no Tool and no command does it.
- The Project record keeps the name and the icon of a Project. Its actions are a setting.
- ADR 0050 keeps its title: a command of the file is an offer. This ADR says how a person takes
  each kind of offer.
- The glossary entries describe the code on `main` and change with the build.
