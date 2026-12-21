### One row

[S] `KS:1116-1153` unless a line says a different thing.

- **One binding is one row.** The row id is the command, the key and the `when` text. [S] `KL:224-226`, `:345-367`. A command with two bindings shows as two rows with the same title, one below the other. There is no list of keys in one row.
- **A command with no binding has no row.** The rows come from the bindings, not from the list of commands. [S] `KL:345-367`. Such a command shows only in the "Command" menu of "Add keybinding". The commands with no default are `thread.stop`, `thread.regenerateTitle`, `composer.cycleHost`, `composer.increaseEffort` and `composer.decreaseEffort`. [S] `sh/kb:61-170`.
- **Title:** the label of the command. A tooltip on the title shows the command id. [S] `KS:1064-1072`.
- **Badge after the title:** "Custom" or "Project". A default binding has no badge. [S] `KS:1054-1062`, `KL:159-162`. "Project" is the badge of each `script.*` command; it is not a Scope. "Custom" is each binding that is not equal to a default in command, key and `when`. [S] `KL:164-181`.
- **Line below the title:** the word "When", then a small button with the `when` text in a mono font and a chevron. With no condition the button shows "Always". The aria-label is "Edit when clause for {command}". [S] `KS:1074-1100`, `:948-996`.
- **Line below the title of an unassigned row** (with no draft): "No keyboard shortcut assigned. Click Unassigned to set one." [S] `KS:1127-1128`.
- **Right side, in order:** the conflict icon (if a conflict exists), the row menu, the "Save" button (if the row has a draft), the key. [S] `KS:1134-1149`.
- **The row menu** shows on hover, on keyboard focus, while it is open, and always on a touch device. The trigger is an ellipsis icon with the aria-label "Actions for {command}". [S] `KS:1102-1114`, `:1019-1032`.
- **The key at rest** is a button that shows one key cap for each part. The aria-label is "Edit shortcut for {command}: {shortcut}". [S] `KS:905-927`, `:109-118`.
- **The parts of a key.** macOS: `⌃`, `⌥`, `⇧`, `⌘`, then the key, in this order, with no separator. Other systems: "Ctrl", "Alt", "Shift", "Meta", then the key. `mod` shows as `⌘` on macOS and as "Ctrl" on other systems. [S] `web/kb:356-380`. Key names: "Space", "Esc", "Up", "Down", "Left", "Right", "PageUp", "PageDown"; one letter shows in upper case; each other name gets a first capital. [S] `web/kb:343-354`.
- **An unassigned row** shows the muted word "Unassigned" in place of the key caps. [S] `KS:920-923`.

Row menu items:

| Item (exact)       | Shows when                                                  | Effect                                                                      | Source                                |
| ------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------- |
| "Reset to default" | The badge is "Custom" and the command has a default         | Replaces the binding of the row with the default key and the default `when` | `KS:1013`, `:1034-1038`, `:1673-1685` |
| "Unassign" (red)   | The binding is a default                                    | Saves the same key with `when: "false"` in place of the row                 | `KS:1014`, `:1039-1043`, `:1663-1671` |
| "Remove" (red)     | The binding is not a default, and the row is not unassigned | Removes the rule                                                            | `KS:1016`, `:1044-1048`, `:1629-1661` |

- Each item is disabled during a save of the same command. [S] `KS:1026`, `:1452`.
- No item has a confirmation dialog. [S] `KS:1033-1049`.
- A default row has only "Unassign". An unassigned row has only "Reset to default". A `script.*` row has only "Remove". An added "Custom" row of a command that has a default has "Reset to default" and "Remove". [S] derived from the three conditions above.
