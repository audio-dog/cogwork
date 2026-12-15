# Contracts glossary: Settings

Part of the [contracts glossary](./GLOSSARY.md).

The Scopes that hold a setting are in the [configuration](./GLOSSARY-configuration.md) part: **Scope** and **Resolution**.

**Setting definition**:
The one description of a setting: its key, the schema and the default of its value, the Scopes that can hold it, and its title. Each surface that shows, searches, checks or changes a setting reads it, so a setting always has a value and a source. A setting is in the product only when it has a Setting definition. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: preference (say setting), option (a Harness has options: see **Option descriptor**), field, config key

**Settings file**:
A file that holds the values that a person set at one Scope, as a flat object of setting keys. There are three: one for the machine, the settings file in the Project folder, and one for each Project in the Data folder. A person can edit each one by hand, and the daemon is the one part of Cogwork that writes one. A file that does not parse changes no value: Cogwork keeps the last values that it read with success. The keybindings have their own file. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md), and ADR 0050 for the file in the Project folder.
_Avoid_: config file, dotfile, Control store (it holds no setting)

**App command**:
An action of the app window that has an id, such as `sidebar.toggle`. The Keybindings page, the command palette and the desktop menu show the same list. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: command without a qualifier (in ADR 0050 a command is a shell command of the Project file), action (a Project action is a named shell command), shortcut (that is the key, not the action)

**Keybinding rule**:
One line that binds a key to an **App command**, with an optional `when` condition. The file of the person holds only the rules of the person: the defaults are in the code, a later rule has priority, and a rule can remove a default. Keybinding rules are for the machine only. See ADR [0062](../../docs/adr/0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
_Avoid_: shortcut, hotkey, keymap
