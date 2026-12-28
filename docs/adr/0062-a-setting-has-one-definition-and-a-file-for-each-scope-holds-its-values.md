# 0062 — A setting has one definition, and a file for each Scope holds its values

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1709](https://github.com/audio-dog/cogwork/issues/1709), with the maintainer. The
  resolution comment on that ticket has the table of decisions (SET-01 to SET-24).
- **Amends:** ADR [0013](./0013-two-settings-families-with-different-scope-sets.md) (a setting is no
  longer a row of the Control store), ADR
  [0015](./0015-one-control-store-with-engine-owned-migrations.md) (the Control store holds no
  setting), and ADR [0016](./0016-one-management-contract-for-the-app-and-the-cli.md) (a `Set*`
  command writes a Settings file).
- **Builds on:** ADR [0011](./0011-contribution-kinds-are-flat-and-have-no-umbrella-noun.md) (Scope
  and Resolution), ADR
  [0060](./0060-a-project-has-a-minted-identity-and-a-repository-is-known-by-its-path.md) (the
  `ProjectId`, and the folder of the Private project overlay), ADR
  [0050](./0050-a-project-can-have-a-settings-file-and-its-commands-are-offers.md)
  (the settings file of a Project), ADR
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md)
  (a Tool that changes settings needs Full access), and ADR
  [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) (the Tool catalog).
- **Changes:** the glossary terms **Control store**, **Settings profile**, **Private workspace
  overlay**, **Scope**, **Resolution** and **Operation settings** get a dated note. The terms
  **Setting definition**, **Settings file**, **App command** and **Keybinding rule** are new.
- **Amended by:** ADR
  [0069](./0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md)
  (2026-12-16). The Project actions are a setting, a list, and not a field of the Project record.
  The settings file of the Project folder is `.cogwork/settings.json`, the **Project file**. The
  "on" state of a custom worktree command is a row in the Control store.
- **Amended on 2026-12-17** by [the resolution of the prototype ticket](https://github.com/audio-dog/cogwork/issues/1738#issuecomment-7820668432),
  with the maintainer. The files that a person edits have the extension `.jsonc`: `settings.jsonc`,
  `keybindings.jsonc` and `projects/<ProjectId>/settings.jsonc`. In a `.json` file, an editor shows
  an error for a comment unless a `$schema` key loads the schema of Cogwork, and a list, such as the
  keybindings, cannot hold that key. The "Evidence" section has a dated note.
- **System:** shared. The chat and the AFK system read a setting through the same function. The
  keybindings and the Settings pages are chat only.

## Context

The chat spec takes the settings of t3code: when a behaviour is in the spec, its setting is in the
spec also (rule R1 of the feature decisions). t3code has about 200 settings.

**Cogwork on `main`** (read in source). Settings are in five places: the Control store tables
`operation_settings`, `contribution_settings` and `harness_settings`, the file
`window-preferences.json` of the desktop app, and `localStorage` for the theme. There are three
Operation settings. `resolveOperationSetting` gives `null` when no row exists, and each caller
supplies its own default. There is no keybinding system and no list of commands.

**t3code** (read in source and in docs, commit `61ee644f16f3`).

- Two Effect Schema structs hold the settings, and each field holds its default. The machine
  settings are in `settings.json`, the keybindings are in `keybindings.json`, and t3code watches the
  two files.
- A project can override 29 named settings (`PROJECT_SCOPED_SERVER_SETTING_KEYS`). The overrides
  are in the machine file, keyed by the project id. The order is: project override, machine setting,
  `t3.json`, built-in default.
- When `settings.json` does not parse, all settings go to their defaults until a person repairs it.
- The list of search titles (about 180) is written by hand, apart from the schema.
- `keybindings.json` holds all rules, the defaults included. Startup adds each new default.
- The tool `t3_environment_preferences_update` changes five fields.

## Decision

### One table of Setting definitions

A **Setting definition** is the one description of a setting. It is in `packages/contracts`. It has:

- a key, such as `chat.sendShortcut`;
- a schema for the value, and a default;
- the Scopes that can hold the setting;
- a title and a description;
- a mark when the setting has no row on a Settings page;
- a mark when the `settings` Tool cannot change it.

The Settings pages, the search, the Tool, the JSON Schema for an editor and the engine all read this
table. One function gives the value of a setting and the source of that value. It always gives a
value, because the default is in the definition.

A switch for a thing that a person adds, such as an MCP server or a Harness account, is a setting
whose key has a second part: the identity of the thing. It is not a nested object.

### A file for each Scope

The maintainer decided that a person can edit the settings by hand, as in t3code. Each Scope that
holds settings has one **Settings file**, and the three files have one form: a flat object of setting
keys, with only the values that a person set.

| Scope                                                       | File                                                    | Who writes it                        |
| ----------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------ |
| Settings profile, and the machine facts of the Runtime host | `settings.json` at the root of the Data folder          | The person, and the daemon           |
| Project input                                               | The settings file in the Project folder (ADR 0050)      | The people who commit to the Project |
| Private project overlay                                     | `projects/<ProjectId>/settings.json` in the Data folder | The person, and the daemon           |

The names **Project input** and **Private project overlay**, and the folder `projects/<ProjectId>/`,
are the target of ADR 0060. On `main` they are **Workspace input**, **Private workspace overlay** and
`workspaces/<WorkspaceId>/`.

- **The format is JSON with comments.** The daemon is the one part of Cogwork that writes a file.
  It changes one key and keeps the other text.
- **The daemon watches the files** and applies a change with no restart. The app has a command that
  opens a file.
- **The daemon makes a JSON Schema** from the Setting definitions, so an editor completes a key and
  shows a value that is not valid.
- **The Control store holds no setting.** The install records and the bindings of a Project stay
  there.

A person sees two levels in the app: the machine, and one Project. A thread with no Project uses the
machine level. A Run uses the settings of the Project of its thread.

### The order of the sources

From low to high: the default, the machine file, the Project file, the value that a person set for
the Project in the app. The higher source replaces the full value. Nothing merges by field.

This is the direction that the glossary already has. It is not the order of t3code, where a machine
value has priority over the file of the project. The maintainer decided this with an example: the
Project file says "submodules: skip", and the person set "recursive" for the machine. In Cogwork the
file applies in that Project. The person can set a different value for the Project in the app, which
is what ADR 0050 requires.

A Project can override the settings that a t3code project can override, for the features that are in
the chat spec. Each other setting is read-only in the Project view.

### What is not a setting

- **What the app remembers from use:** the size of a panel, the choice in the View menu, the last
  selection. It is window state. It has no default and no reset.
- **A field of the Project record:** the name, the icon, the Project actions.
- **A secret.** It is in the Credential store.

### A value or a file that is not valid

- **Cogwork never deletes what a person wrote.** A key that the table does not have, or a value that
  fails its schema, is ignored. The next source applies, and Settings shows the problem at that row.
- **A file that does not parse.** Cogwork keeps the last values that it read with success, shows the
  error with its line, and does not write to the file until the person repairs it. The daemon keeps
  a copy of the last good values in `cache/`, so a restart gives the same result. Without the copy,
  the defaults apply.
- **No schema version and no migration.** Nothing is released.

### Search, reset, and the mark for the source

- **Search.** The index comes from the Setting definitions and from the layout of the pages. A check
  fails when a setting has no place on a page and no mark for "file only". A result shows
  "Page › Section", opens the page, and scrolls to the row.
- **Reset.** A reset removes the key from the file: "Reset to default" for the machine, "Reset to
  inherited" for a Project.
- **The mark.** A row shows one of four sources: the default, the machine, the Project file, the
  Project.
- **The pages copy the behaviour of t3code:** a Project selector at the top, and an icon on each row
  that shows the chain of sources. A UI prototype decides the look.
- **Note (2026-12-28).** The UI prototype changed this section, and the prototype of the files changed
  the table "A file for each Scope":
  - A row has no mark for the source of its value and no view of the chain of sources. There is one
    exception: with a Project selected, a row whose value comes from the Project file shows the text
    "Project file" after its title.
  - The words of a reset are "Reset to default" for the machine and "Reset to inherited value" for a
    Project.
  - The files of the table are `settings.jsonc` for the machine, `.cogwork/settings.jsonc` for the
    Project input, and `projects/<ProjectId>/settings.jsonc` for the Private project overlay.

Proves: AS-3238

### App commands and keybindings

- **An App command** is an action of the app window that has an id, such as `sidebar.toggle`. One
  list of ids is in `packages/contracts`, with the ids of t3code for the features that are in the
  chat spec. The Keybindings page, the command palette and the desktop menu read this list.
- **The keybindings are in `keybindings.json`** at the root of the Data folder. They are for the
  machine only.
- **The file holds only the rules of the person.** The defaults stay in the code, so a new default
  in a later version needs no change to the file. A later rule has priority. A rule can remove a
  default, and "Unassign" writes such a rule.
- **A Keybinding rule** is `{ key, command, when }`. The `when` condition takes the grammar of
  t3code: a context key, `!`, `&&`, `||` and parentheses. A context key that is not known is false.

### The Tool for the agent

The Tool has the name `settings`. It has three actions:

- **find:** a text gives the Setting definitions that match, each with its value and its source;
- **set:** a value for the machine or for one Project;
- **reset.**

It also reads and changes the Keybinding rules of the person. A change needs a thread in Full access
that is not in plan mode (ADR 0054). A value that fails its schema comes back as data. The Tool
cannot change the default Permission mode.

An agent in Full access can also edit a Settings file, as the person can. The Harness applies its
own rule to that edit. The limit on the default Permission mode is thus a rule of the Tool only.

### What goes

The tables `operation_settings`, `contribution_settings` and `harness_settings`, the file
`window-preferences.json`, and the theme in `localStorage`. The daemon holds the theme, and the
window keeps a copy for its first paint. The Workflows spec decides which Operation settings and
which daemon limits stay as Setting definitions.

## Evidence

- **Ran** (`jsonc-parser` 3.3.1, in a temporary folder). A change of a value keeps each comment. A
  removal of a key removes the comments on that key. One defect: when the last key has a comment at
  the end of its line, a new key takes that comment. A file that does not parse gives the position
  of each error.
- **Read in source, not run.** `Schema.toJsonSchemaDocument` is in the installed Effect.
- **Not run.** The file watch when an editor saves with a rename, and the copy of the last good
  values. A prototype ticket on the map holds these.
- **Note (2026-12-17).** The prototype ran each call, on macOS and on Linux: the JSON Schema from
  the Setting definitions in the JSON language service of VS Code, the file watch, the edit, and the
  copy of the last good values. `jsonc-parser` has three defects, not one. A removal of the first
  key removes the comments above the next key, and a removal of a later key removes the comment at
  the end of the line of the key before. Cogwork corrects the three with its own code for an insert
  and for a removal. See [the resolution of the prototype ticket](https://github.com/audio-dog/cogwork/issues/1738#issuecomment-7820668432).

## Considered options

- **Rows in the Control store, with no file.** The agent recommended this. It has one authority,
  no watcher and no parse error. The maintainer rejected it: a person must be able to edit the
  settings by hand, as in t3code.
- **The overrides of each Project in the machine file,** keyed by the Project id, as in t3code.
  Rejected. ADR 0060 already gives the Private project overlay a folder, and one form for three
  files is simpler than a nested object in one.
- **The order of t3code,** where the machine value has priority over the Project file. Rejected. The
  effect of the file then depends on whether the person ever set the machine value, and the person
  cannot see that.
- **The defaults for a file that does not parse,** as in t3code. Rejected. A typo can then change a
  value that removes data, such as the days that Cogwork keeps the conversation of a Run.
- **All default rules in `keybindings.json`,** as in t3code. Rejected. The file then changes at
  startup, and a person cannot see which rules are their own.
- **A short list of settings that an agent can change,** as in t3code. Rejected. Rule R2 says the
  agent must be able to control the app.

## Consequences

- An agent can go around the Tool with a file edit. This is the same as before: an agent in Full
  access can do what the person can (ADR 0052).
- The "on" state of an offer of the Project file (ADR 0050) cannot be in a Settings file, because an
  agent can edit that file. The ticket for the Project file decides where it is.
- A setting that exists only in the file is possible. Its description in the JSON Schema is its
  documentation.
- The glossary entries describe the code on `main` and change with the build.
