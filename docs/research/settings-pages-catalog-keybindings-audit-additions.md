# Settings pages catalog: Keybindings, the rows of the audit

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The words and the short names are in `settings-pages-catalog-keybindings.md`. This file has the rows that the audit of 2026-12-18 added. The audit read each source file of the page again, ran the row functions again with a script (`tsx`, outside the repo), compared each row of the t3code survey and of the assessment, and compared each rule of ADR 0062.

## Keybindings

### Item rows that the audit added

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-321 | Search field of the toolbar (SP-KB-7): the input type | — | A text input with the role `searchbox`. The Enter key of an on-screen keyboard shows "search" (`enterKeyHint`). Enter does nothing: the list is filtered while the person types. | NS-view | ST-03 | `KS:120-158` (`P:42-46`) | W |
| SP-KB-322 | "Unassigned" row, during a recording with no key recorded | "No keyboard shortcut assigned. Click Unassigned to set one." and, in the field, "Press shortcut" | The line below the title stays the sentence of SP-KB-64 until a key is recorded. Then the row has a draft, and the "When" line shows with the `when` of the removed default. | NS-view | ST-03 | `KS:1127-1128` (`R:308-310`) | W |
| SP-KB-323 | "Command" menu: a command that has a row | — | A person can select each command, also one that has one or more rows. The key caps of SP-KB-104 show its bindings. A save then adds one more rule for the command. The code sets no focus after a choice: where the focus goes was not seen in the app. | NS-view | ST-03 | `KS:1238-1310` (`N:52-62`) | W |
| SP-KB-324 | "When" editor: the group inside a negated group | — | The group below a pressed "Not" toggle (SP-KB-95) has no minus button of its own. The minus button of the negated group removes the two together. `!!a` is correct text: it shows as a negated group that holds the condition line of `!a`. | NS-rule | ST-03 | `KS:410-578` (`WE:262-295`) | W |
| SP-KB-325 | "When" editor: a group that gets the operator of its parent | — | When a person changes the operator of a group to the operator of the group around it, the two groups become one flat list (SP-KB-94: parts with the same operator show as one list). The text loses the parentheses. | NS-rule | ST-03 | `KS:410-578` (`WE:297-305`; `W:104-110`) | W |
| SP-KB-326 | A rule of the person whose command is not in the list | Title from the id: `nope.thing` gives "Nope: Thing". Badge "Custom" | The row shows in the group "Other" (or in the group of its prefix), with the key, the "When" line and the menu item "Remove". The "Command" menu also lists the command while the row exists. Such a rule can come only from the file. The build shows it as a file problem (SP-KB-221). Ran on 2026-12-18. | NS-rule | SET-11 | Cogwork (`RS:114-129`, `:253-256`; `D:128-131`, `:247-250`) | S |
| SP-KB-327 | A save that writes a rule twice | — | The prototype does not look for an equal rule of the person. (a) "Add" of a rule that is equal to a rule of the person writes a second equal rule; the page shows one row; "Remove" deletes one of the two, and the row stays. (b) "Save" on a "Custom" row with the key and the `when` of a different rule of the same command gives two equal rules. (c) A `when` draft `false` on a default row writes the remove rule twice, and the row becomes "Unassigned". Ran on 2026-12-18. See SP-KB-330. | NS-rule | SET-12 | Cogwork (`RS:159-193`) | S |
| SP-KB-328 | "New keybinding" with the key of a default and the condition `false` | — | "Save" writes `{ key, command, "when": "false" }`. The page reads it as a remove rule: the default row of that key becomes an "Unassigned" row. This is the same result as "Unassign". Ran on 2026-12-18. | NS-rule | SET-12 | Cogwork (`RS:66-67`, `:159-160`) | W |
| SP-KB-329 | A rule with `when: "false"` whose command has no default with that key | Badge "Custom". "When": `false` | It shows as a usual row with the key caps and the condition `false`, not as "Unassigned". The menu has "Remove", and "Reset to default" when the command has a default. It never has a conflict, and it has no key cap in the "Command" menu. It can stand for a remove rule of a default that a later version of Cogwork does not have. Ran on 2026-12-18. | NS-rule | SET-12 | Cogwork (`RS:66-67`, `:204-208`) | S: see SP-KB-331 |

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-KB-330 | **No rule twice in the file.** Before a write, the build removes a rule of the person that is equal to a different rule of the person (same command, same canonical key, same `when`), and it writes one remove rule for one default. Or it refuses the save with a message at the row. | The prototype writes each rule (SP-KB-327). | SET-12 |
| SP-KB-331 | **A later version of Cogwork changes the defaults** (ADR 0062: "a new default in a later version needs no change to the file"). A new default shows as a default row with no file change. When a rule of the person has the same chord, the rule of the person has priority, and the conflict warning shows. A remove rule whose default is gone (SP-KB-329), and a rule whose command id is gone (SP-KB-326): decide between "ignore with no message" and "a file problem". | One version only. | ADR 0062; `srv/kb:521-556` |
| SP-KB-332 | **The problem display for `keybindings.jsonc` (SP-D16).** The banner at the top of this page (SP-FR-144) lists each problem of the file, with the file name `keybindings.jsonc`: a file that does not parse (SP-KB-209) and each rule that is not valid (SP-KB-221), with the place of the rule in the file. A rule that has a row also shows the warning text at that row, in the form of SP-FR-146. A rule with no row shows only in the banner. The problems are the same for each Project choice. The frame reads only the three Settings files for problems (SP-FR-136): the build adds `keybindings.jsonc`. | No fixture breaks `keybindings.jsonc`. | SP-D16; ADR 0062 ("A value or a file that is not valid") |
| SP-KB-333 | **The keys that a person can record.** t3code accepts: one character, Space, Escape with a modifier, the four arrow keys, F1 to F99, Enter, Tab, Backspace, Delete, Home, End, PageUp, PageDown. Check each of these with the recorder of the library in the window, and the key cap that each one shows. Bare Backspace and bare Delete are not recorded (SP-KB-48). | Only a test in happy-dom ran. | `KL:628-656`; the assessment, "Not run" |
| SP-KB-334 | **`aria-keyshortcuts`.** The library has `formatForAria` and `useFormatForAria` for this attribute. Decide if a control of the app that an App command runs (a button, a menu item) gets the attribute with the key that works now. | Not a part of this page. | The assessment, "Display" |
| SP-KB-335 | **Defaults of one character:** `C`, `T` and `L` for `usage.cost`, `usage.tokens` and `usage.limits`, with `usagePageOpen`. They must not run while a person types in a text field. WCAG 2.1.4 asks that a person can turn off or change a shortcut of one character: this page is the way to change it. The library has `useSuspendCharacterKeys` for a switch. | No dispatch exists. | The assessment, "Other"; SP-KB-Q4 |
| SP-KB-336 | **Escape and an open dialog, popover or menu.** In the library a global `Escape` gives way to an open dialog, popover or menu. The dispatch of Cogwork must keep this: Escape closes the top thing first. The Escape rules of this page (SP-KB-9, SP-KB-10, SP-KB-47, SP-KB-55) and of the frame (SP-FR-13, SP-FR-14) depend on it. | No dispatch exists. | The assessment, "Matching and dispatch" |
| SP-KB-337 | **Focus in the "New keybinding" row.** After a choice in the "Command" menu, focus goes to the key field, and the recording starts. Escape in the open menu closes only the menu. | The code sets no focus (SP-KB-323). Not seen in the app. | Cogwork |
| SP-KB-338 | **No keybindings for one Project.** The build must not make a `keybindings.jsonc` in the folder of a Project, must not read Keybinding rules from the Project file (`.cogwork/settings.jsonc`), and must not give the `settings` Tool a Project level for a rule. A `script.{id}.run` rule is in the file of the machine as each other rule. | The prototype has one list, and this must stay. | SP-D2, SET-12, ADR 0062 ("They are for the machine only") |
| SP-KB-339 | **A file that comes from a different place.** A `keybindings.json` of t3code, or a file from a different operating system, is read as each other file: each rule goes through `validateHotkey`. A named key in lower case (`mod+enter`) gives a file problem (SP-KB-233). `Control+K` means a different chord on macOS and on Windows. Cogwork has no import step: decide if it needs one. | Not built. | The assessment, "The key text"; SP-KB-307 |
| SP-KB-340 | **A message at the row for a rule that the page cannot save,** when the build has limits (SP-KB-210) or refuses a duplicate (SP-KB-330). The words are not decided. | No limit and no check. | `con/kb:4-8` |

## Left out (added by the audit)

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Keybindings of one Project | Not in t3code. Not added | SP-D2: the Project picker changes nothing on this page |
| `useHotkeyHint` of the library (a label that shows while a modifier is held) | Not in t3code. Not added | The ticket does not ask for it |
| The app hotkey list of the library (`defineAppHotkeys`, `CustomHotkeys`, `useCustomHotkeys`, `findAppHotkeyConflicts`) | Reject | It has one hotkey for each id, no order of rules and no `when` (Review 1; the assessment, "The fit with ADR 0062") |

## The rules of ADR 0062, section "App commands and keybindings", and their rows

| Rule of the ADR | Rows |
| --- | --- |
| An App command is an action of the app window that has an id | The words in the first file; the table in `-commands` (82 commands; the audit made it again from the code) |
| One list of ids is in `packages/contracts`, with the ids of t3code for the features in the chat spec | SP-KB-224 (build); SP-KB-319; "Left out" (12 ids) |
| The Keybindings page, the command palette and the desktop menu read this list | SP-KB-224, SP-KB-230, SP-KB-232 (build) |
| The keybindings are in `keybindings.json` at the root of the Data folder | SP-KB-12, SP-KB-200, SP-KB-201; the name is `keybindings.jsonc` (SP-KB-312, SP-Q512) |
| They are for the machine only | SP-KB-6, SP-KB-34, SP-KB-338 (build) |
| The file holds only the rules of the person; the defaults stay in the code | SP-KB-302, SP-KB-306; step C in `-file-rules` |
| A new default in a later version needs no change to the file | SP-KB-331 (build) |
| A later rule has priority | `-file-rules`, "The form of a rule"; SP-KB-68; SP-KB-225, SP-KB-228 (build) |
| A rule can remove a default, and "Unassign" writes such a rule | SP-KB-60, SP-KB-63, SP-Q500; `-file-rules` |
| A Keybinding rule is `{ key, command, when }` | `-file-rules`, "The form of a rule"; the key text is the form of the library (SP-KB-307, SP-D3) |
| The `when` grammar of t3code: a context key, `!`, `&&`, `\|\|`, parentheses | SP-KB-77, SP-KB-83, SP-KB-84 |
| A context key that is not known is false | SP-KB-87, SP-KB-88 (the warning on the page); SP-KB-226 (build: the evaluation) |
| The `settings` Tool reads and changes the Keybinding rules of the person | SP-KB-222 (build) |
| The daemon watches the files; a value or a file that is not valid | SP-KB-208, SP-KB-209, SP-KB-221, SP-KB-332 (build) |
