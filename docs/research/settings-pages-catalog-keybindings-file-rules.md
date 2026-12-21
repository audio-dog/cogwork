# Settings pages catalog: Keybindings, the rules in the file

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The words and the short names are in `settings-pages-catalog-keybindings.md`. The prototype code of this file is `settings-prototype-page-keybindings-rows.ts` (`RS`). Each example below was run against that code on 2026-12-18 with a script (`tsx`, outside the repo), not only read.

## The form of a rule

- The file is `keybindings.jsonc` at the root of the Data folder. It holds a list of rules of the person, and no default rule (SET-12, ADR 0062).
- One rule: `{ "key": "Mod+Shift+K", "command": "sidebar.toggle", "when": "!terminalFocus" }`. The order of the fields is `key`, `command`, `when`.
- `key` is the key text of the library (SP-D3): modifiers `Mod`, `Control`, `Alt`, `Shift`, `Meta`, then the key, joined with `+`. A letter is upper case. A named key has its exact name: `Enter`, `ArrowUp`, `F6`, `Escape`, `Tab`, `Backspace`. Shift with a symbol is the symbol: `Mod+{`, not `Mod+Shift+[`.
- `when` is left out when the rule has no condition. The page never writes `"when": ""`.
- **The rule that removes a default** (the remove rule) has the `key` and the `command` of the default, and `"when": "false"`: `{ "key": "Mod+B", "command": "sidebar.toggle", "when": "false" }`. It matches a default on `command` and `key`. It does not look at the `when` of the default.
- A later rule in the file has priority over an earlier rule, and each rule of the person has priority over each default.
- Before a write, the page puts the key text in the library form: `mod+shift+k` becomes `Mod+Shift+K`. Text that the library does not know, or knows only with a warning (`mod+enter`), is written unchanged.
- The canonical key text depends on the system. On macOS `Meta+{` is written as `Mod+{`. On Windows and Linux `Control+Enter` is written as `Mod+Enter`. The file is for one machine, so this is correct.

## The rules that an action writes

"Row" means the row where the person acts. "File" means the list of rules of the person. Step C ("clean") is in the next section.

| Action                                                                        | Rules written to or removed from `keybindings.jsonc`                                                                                                                                                                                                 | Example (file before → file after)                                                                                                                                            |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Add** ("New keybinding" row, "Save")                                        | One rule `{ key, command, when }` is added at the end of the file. Then step C.                                                                                                                                                                      | empty → `[{"key":"Mod+.","command":"thread.stop"}]`                                                                                                                           |
| **Change the key of a default row** ("Save")                                  | Two rules are added at the end of the file, in this order: the remove rule for the old key, then the rule with the new key and the `when` of the draft. Then step C. The page shows the pair as one "Custom" row.                                    | empty → `[{"key":"Mod+B","command":"sidebar.toggle","when":"false"},{"key":"Mod+Shift+K","command":"sidebar.toggle"}]`                                                        |
| **Change only the `when` of a default row** ("Save")                          | The same two rules: the remove rule for the key, then a rule with the same key and the new `when`. Then step C.                                                                                                                                      | empty → `[{"key":"Mod+[","command":"navigation.back","when":"false"},{"key":"Mod+[","command":"navigation.back","when":"!terminalFocus && isDesktop"}]`                       |
| **Change the key or the `when` of a "Custom" or "Project" row** ("Save")      | The rule of the row is replaced at its place in the file. No rule is added. A remove rule before it stays. Then step C.                                                                                                                              | `[{"key":"Mod+B",…,"when":"false"},{"key":"Mod+Shift+K","command":"sidebar.toggle"}]` → `[{"key":"Mod+B",…,"when":"false"},{"key":"Mod+Shift+J","command":"sidebar.toggle"}]` |
| **"Unassign"** (default row)                                                  | One remove rule is added at the end of the file. No step C. The row becomes an "Unassigned" row.                                                                                                                                                     | empty → `[{"key":"Mod+B","command":"sidebar.toggle","when":"false"}]`                                                                                                         |
| **Record a key on an "Unassigned" row** ("Save")                              | One rule with the new key and the `when` of the draft (the `when` of the removed default, if the person did not change it) is put directly after the remove rule of the row. The remove rule stays. Then step C. The pair shows as one "Custom" row. | `[{"key":"Mod+B",…,"when":"false"}]` → `[{"key":"Mod+B",…,"when":"false"},{"key":"Mod+Shift+K","command":"sidebar.toggle"}]`                                                  |
| **"Reset to default"** ("Custom" row or "Unassigned" row)                     | Each rule of the person with the command of the row is removed: the rule of the row, each remove rule of the command, and each other key that the person added for the command. Nothing is written.                                                  | `[{"key":"Mod+B",…,"when":"false"},{"key":"Mod+Shift+K","command":"sidebar.toggle"}]` → empty                                                                                 |
| **"Remove"** ("Custom" or "Project" row)                                      | The one rule of the row is removed. No other rule changes. When the rule was the replacement of a default, its remove rule stays, and the page then shows an "Unassigned" row for that default.                                                      | `[{"key":"Mod+B",…,"when":"false"},{"key":"Mod+Shift+K","command":"sidebar.toggle"}]` → `[{"key":"Mod+B","command":"sidebar.toggle","when":"false"}]`                         |
| **A save that is equal to a default** (same command, same chord, same `when`) | The rule is not written. The remove rule of that default is removed too (step C). This applies to "Add" and to each "Save".                                                                                                                          | Add `sidebar.toggle`, `Mod+B`, Always: empty → empty. "Unassigned" row of `Mod+B`, record `Mod+B`, "Save": `[{"key":"Mod+B",…,"when":"false"}]` → empty                       |

Audit of 2026-12-18: a second script ran `addKeybindingRule`, `saveKeybindingRow`, `unassignKeybindingRow`, `resetKeybindingRow` and `removeKeybindingRow` again for each line of the table. Each result is equal to the example. Three results that the table does not have are in SP-KB-327 to SP-KB-329 (`settings-pages-catalog-keybindings-audit-additions.md`).

More facts:

- A command with two defaults: a change to one default removes only that default. Example: `chat.new` has `Mod+N` and `Mod+Shift+O`. A new key `Mod+Alt+M` on the `Mod+N` row writes `[{"key":"Mod+N","command":"chat.new","when":"false"},{"key":"Mod+Alt+M","command":"chat.new","when":"!terminalFocus"}]`. The `Mod+Shift+O` row stays a default row.
- "Reset to default" on one row of such a command resets each row of the command.
- A `script.*` rule has no default. "Save" replaces it in place. "Remove" deletes it. Example: `[{"key":"Mod+Shift+R","command":"script.dev.run"},{"key":"Mod+Alt+T","command":"script.test.run"}]`, "Remove" on "Run Script: Dev" → `[{"key":"Mod+Alt+T","command":"script.test.run"}]`.
- The prototype keeps the rules in the memory of the page. The build writes the file, and keeps each comment and the order of the other rules (see SP-KB-201).

## Step C: the clean step after an "Add" or a "Save"

The page reads the full list after the change and removes:

1. each rule of the person that is equal to a default rule (same command, same canonical key text, same `when` text in the form of SP-KB-77);
2. each remove rule whose default is restored by a rule of point 1 in the same list.

Thus the file never holds a default, and a default that the person puts back by hand comes back as a default row with no badge.

## How the page reads the rules (the merge)

1. Each rule is made canonical: the key text through the library, the `when` text through the parser (SP-KB-77). A `when` that is not correct stays as its text.
2. A rule of the person with `when` equal to `false` is a remove rule if a default has the same command and key. A `when: "false"` rule for a command and key with no such default is a usual row with the condition `false`.
3. The default rows are each default that no remove rule removes.
4. The rows of the person are each rule of the person. Exception: a remove rule does not show when the next rule in the file has the same command and is not a remove rule (the pair is one changed default).
5. A remove rule that shows is an "Unassigned" row.
6. Two rows with the same command, key and `when` are one row.
7. Each row of the person knows "its default", for "Reset to default" and for the "Unassigned" row: the default that its remove rule removes; if none, a removed default of the command; if none, the first default of the command; if none, the command has no default.
8. The rows are sorted (SP-KB-29) and put in groups.

## Not in the prototype

The rules above are the file model only. The prototype does not run a command for a key press. The part "The build must also make" (`settings-pages-catalog-keybindings-build.md`) lists the merge at run time, the `when` evaluation and the choice of the rule.
