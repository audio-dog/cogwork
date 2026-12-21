# Settings pages catalog: Keybindings, the rows of the audit: part 2 of 2

Part of [Settings pages catalog: Keybindings, the rows of the audit](./settings-pages-catalog-keybindings-audit-additions.md).

## The build must also make (not in the prototype)

| ID        | What                                                                                                                                                                                                                                                                                                                                                                                       | Why it is not in the prototype | Source                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ----------------------------------------- |
| SP-KB-339 | **A file that comes from a different place.** A `keybindings.json` of t3code, or a file from a different operating system, is read as each other file: each rule goes through `validateHotkey`. A named key in lower case (`mod+enter`) gives a file problem (SP-KB-233). `Control+K` means a different chord on macOS and on Windows. Cogwork has no import step: decide if it needs one. | Not built.                     | The assessment, "The key text"; SP-KB-307 |
| SP-KB-340 | **A message at the row for a rule that the page cannot save,** when the build has limits (SP-KB-210) or refuses a duplicate (SP-KB-330). The words are not decided.                                                                                                                                                                                                                        | No limit and no check.         | `con/kb:4-8`                              |

## Left out (added by the audit)

| Row of t3code                                                                                                          | Answer (Defer / Reject)  | Reason or feature ID                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Keybindings of one Project                                                                                             | Not in t3code. Not added | SP-D2: the Project picker changes nothing on this page                                                             |
| `useHotkeyHint` of the library (a label that shows while a modifier is held)                                           | Not in t3code. Not added | The ticket does not ask for it                                                                                     |
| The app hotkey list of the library (`defineAppHotkeys`, `CustomHotkeys`, `useCustomHotkeys`, `findAppHotkeyConflicts`) | Reject                   | It has one hotkey for each id, no order of rules and no `when` (Review 1; the assessment, "The fit with ADR 0062") |

## The rules of ADR 0062, section "App commands and keybindings", and their rows

| Rule of the ADR                                                                                      | Rows                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| An App command is an action of the app window that has an id                                         | The words in the first file; the table in `-commands` (82 commands; the audit made it again from the code) |
| One list of ids is in `packages/contracts`, with the ids of t3code for the features in the chat spec | SP-KB-224 (build); SP-KB-319; "Left out" (12 ids)                                                          |
| The Keybindings page, the command palette and the desktop menu read this list                        | SP-KB-224, SP-KB-230, SP-KB-232 (build)                                                                    |
| The keybindings are in `keybindings.json` at the root of the Data folder                             | SP-KB-12, SP-KB-200, SP-KB-201; the name is `keybindings.jsonc` (SP-KB-312, SP-Q512)                       |
| They are for the machine only                                                                        | SP-KB-6, SP-KB-34, SP-KB-338 (build)                                                                       |
| The file holds only the rules of the person; the defaults stay in the code                           | SP-KB-302, SP-KB-306; step C in `-file-rules`                                                              |
| A new default in a later version needs no change to the file                                         | SP-KB-331 (build)                                                                                          |
| A later rule has priority                                                                            | `-file-rules`, "The form of a rule"; SP-KB-68; SP-KB-225, SP-KB-228 (build)                                |
| A rule can remove a default, and "Unassign" writes such a rule                                       | SP-KB-60, SP-KB-63, SP-Q500; `-file-rules`                                                                 |
| A Keybinding rule is `{ key, command, when }`                                                        | `-file-rules`, "The form of a rule"; the key text is the form of the library (SP-KB-307, SP-D3)            |
| The `when` grammar of t3code: a context key, `!`, `&&`, `\|\|`, parentheses                          | SP-KB-77, SP-KB-83, SP-KB-84                                                                               |
| A context key that is not known is false                                                             | SP-KB-87, SP-KB-88 (the warning on the page); SP-KB-226 (build: the evaluation)                            |
| The `settings` Tool reads and changes the Keybinding rules of the person                             | SP-KB-222 (build)                                                                                          |
| The daemon watches the files; a value or a file that is not valid                                    | SP-KB-208, SP-KB-209, SP-KB-221, SP-KB-332 (build)                                                         |
