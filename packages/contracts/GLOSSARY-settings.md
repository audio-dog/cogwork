# Contracts glossary: Settings

Part of the [contracts glossary](./GLOSSARY.md).

The Scopes that hold a setting are in the [configuration](./GLOSSARY-configuration.md) part: **Scope** and **Resolution**.

**Setting definition**:
The one description of a setting: its key, the schema and the default of its value, the Scopes that can hold it, and its title. Each surface that shows, searches, checks or changes a setting reads it, so a setting always has a value and a source. A setting is in the product only when it has a Setting definition. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: preference (say setting), option (a Harness has options: see **Option descriptor**), field, config key

**Settings file**:
A file that holds the values that a person set at one Scope, as a flat object of setting keys. There are three: one for the machine, the **Project file** in the Project folder, and one for each Project in the Data folder. A person can edit each one by hand. The daemon is the one part of Cogwork that writes one, and it never writes the Project file. A file that does not parse changes no value: Cogwork keeps the last values that it read with success. The keybindings have their own file. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: config file, dotfile, Control store (it holds no setting)
_Note (2026-12-17)_: Each Settings file, and the file of the keybindings, has the extension `.jsonc`: `settings.jsonc`, `projects/<ProjectId>/settings.jsonc`, `.cogwork/settings.jsonc` and `keybindings.jsonc`. An editor then shows no error for a comment. See [the resolution of the prototype ticket](https://github.com/audio-dog/cogwork/issues/1738#issuecomment-7820668432).

**Project file**:
The **Settings file** that is committed with the code of a Project: `.cogwork/settings.json` in the Project folder. Cogwork reads only the file of the Project folder: the copy in a worktree folder and a file in a Repository below the Project folder have no effect. Its data applies immediately, and a value that a person set for the Project in the app has priority. It can hold a setting only when the setting is about the code and the work of the team, selects no Harness and no model, gives an agent no more permission, and removes no data. A shell command in it is an **Offer**. See ADR [0050](../../docs/adr/0050-a-project-can-have-a-settings-file-and-its-commands-are-offers.md) and ADR [0069](../../docs/adr/0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md).
_Avoid_: `t3.json`, repo settings, workspace file, Project settings (those are the values of the app also)
_Note (2026-12-17)_: The file is `.cogwork/settings.jsonc`, not `.cogwork/settings.json`. See [the resolution of the prototype ticket](https://github.com/audio-dog/cogwork/issues/1738#issuecomment-7820668432).

**Offer**:
A shell command that the **Project file** holds. It never runs because the file holds it: a person takes it first. There are two kinds. A person imports a **Project action**, and the import is a copy with no link to the file. A person turns on a **Custom worktree command** for its exact text. An agent cannot take an Offer. See ADR [0069](../../docs/adr/0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md).
_Avoid_: approval (an **approval request** comes from an agent during a turn), trust prompt, permission

**Project action**:
A named shell command of a Project. A person starts it from the app, or Cogwork starts it when a worktree folder is made or when a thread settles. The actions of a person are one setting, a list, for the machine and for one Project. Worktree setup is an action that starts when a worktree folder is made. The **Project file** offers actions, and a pull changes no action of the person. See ADR [0069](../../docs/adr/0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md).
_Avoid_: script (the word of t3code), task, command without a qualifier, **App command** (an action of the app window)

**Custom worktree command**:
One of two shell commands of the **Project file**, `create` and `remove`, that make and remove a worktree folder in place of the layout of Cogwork. Each one is an **Offer**. It is on only for the exact text that a person saw, and the "on" state is a row in the Control store, which only the app window writes. While `create` is off, Cogwork makes no worktree folder for that Project, and a Work item that needs one waits for the person. While `remove` is off, Cogwork removes the worktrees itself. See ADR [0069](../../docs/adr/0069-a-person-imports-an-action-of-the-project-file-and-turns-on-its-worktree-commands.md).
_Avoid_: worktree layout (the word of t3code), setup command (that is a **Project action**), hook

**App command**:
An action of the app window that has an id, such as `sidebar.toggle`. The Keybindings page, the command palette and the desktop menu show the same list. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: command without a qualifier (in ADR 0050 a command is a shell command of the Project file), action (a Project action is a named shell command), shortcut (that is the key, not the action)

**Keybinding rule**:
One line that binds a key to an **App command**, with an optional `when` condition. The file of the person holds only the rules of the person: the defaults are in the code, a later rule has priority, and a rule can remove a default. Keybinding rules are for the machine only. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: shortcut, hotkey, keymap

**Context key**:
A name in the `when` condition of a **Keybinding rule** that is true or false at each moment, such as `terminalFocus` or `isMac`. The window holds the value of each one in one table, and a Context key that is not in the table is false. `true` and `false` are Context keys that do not change. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: variable, scope (the word of TanStack Hotkeys, and a different term here), flag
