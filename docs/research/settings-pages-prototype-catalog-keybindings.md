# Catalog of the Settings pages prototype: Keybindings

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The table of the App commands is in the second part, `settings-pages-prototype-catalog-keybindings-commands.md`.

Words used in this file:

- **App command**: an action of the app window that has an id, such as `sidebar.toggle`.
- **Binding**: one key for one App command, with an optional `when` condition.
- **Rule of the person**: one entry `{ key, command, when }` in `keybindings.jsonc`. The defaults are not in the file.
- **Remove rule**: a rule of the person that removes one default.
- Source short names: `KS` = `settings/KeybindingsSettings.tsx`, `KL` = `settings/KeybindingsSettings.logic.ts`, `SS` = `settings/settingsSearch.ts`.
- Each item is Sys C (chat only), because a keybinding is a thing of the app window.

## Keybindings

The page is for the machine only. It has no Project selector. It has no Setting definition.

### Toolbar and page states

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-500 | Search field with the placeholder "Search keybindings". It filters the rows on the command id, the label, the stored key, the key label, the `when` text and the source word. It ignores case and accents. | C | ST-03 | `KS:120-158`, `KL:395-428` | W |
| SP-501 | Escape in the search field clears the text. Escape in an empty field removes focus. | C | ST-03 | `KS:143-151` | W |
| SP-502 | Button "Add keybinding" with a plus icon. It shows the row "New keybinding". It is disabled while that row is open. | C | ST-03 | `KS:1706-1714` | W |
| SP-503 | Icon button with the tooltip "Open keybindings.jsonc". It shows the line "Opened keybindings.jsonc" below the toolbar. It opens no file. | C | ST-32 | `KS:1715-1733` | S |
| SP-504 | Two skeleton blocks show until the list is ready. | C | ST-03 | `KS:1460-1473` | W |
| SP-505 | Empty state "No keybindings match your search." | C | ST-03 | `KS:1768-1772` | W |

### Groups and rows

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-506 | Eight groups in this order: "Navigation", "Threads", "Composer", "Terminal", "Preview & diff", "Appearance", "Project scripts", "Other". A group with no row does not show. | C | ST-03 | `KL:265-317` | W |
| SP-507 | One row for each binding. A command with two bindings has two rows. A command with no binding has no row. The rows are in the order of the command id, then of the key. The `usage.*` rows keep a fixed order. | C | ST-03 | `KL:31-52`, `:345-390` | W |
| SP-508 | Row title: the label of the command. A tooltip on the title shows the command id. | C | ST-03 | `KS:1064-1072` | W |
| SP-509 | Badge "Custom" after the title of a row that comes from a rule of the person. A default row has no badge. | C | ST-03 | `KS:1054-1062`, `KL:159-181` | W |
| SP-510 | Key at rest: one key cap for each part of the key, as a button. macOS shows `⌃ ⌥ ⇧ ⌘`. Other systems show "Ctrl", "Alt", "Shift", "Meta". | C | ST-03 | `KS:905-927`, `apps/web/src/keybindings.ts:343-380` | W |
| SP-511 | Row menu behind an ellipsis button (label "Actions for {command}"). The button shows on hover, on keyboard focus and while the menu is open. | C | ST-03 | `KS:1019-1032`, `:1102-1114` | W |

### The `when` condition

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-512 | Line below the title: the word "When", then a button with the condition in a mono font, or "Always", and a chevron. | C | ST-03 | `KS:1074-1100`, `:948-996` | W |
| SP-513 | A click opens a panel with the heading "When" and the buttons "Condition" and "Group". | C | ST-03 | `KS:633-662` | W |
| SP-514 | Mono text field for the expression, with the placeholder "Always". A change is a draft of the row. | C | ST-03 | `KS:666-675` | W |
| SP-515 | Error below the field: "Use variables with !, &&, \|\|, and parentheses." The part below then shows "Fix the expression above to continue editing visually." and does not accept input. | C | ST-03 | `KL:152`, `KS:714-718` | W |
| SP-516 | One line for each condition: a "Not" toggle, a select of the known conditions, and a minus button ("Remove condition"). | C | ST-03 | `KS:382-407` | W |
| SP-517 | A group: a select with "and" and "or", the buttons "Condition" and "Group", a minus button ("Remove group and its conditions"), and its conditions on a tree line. The minus button at the top level has the label "Clear all conditions". | C | ST-03 | `KS:410-578`, `KL:124-134` | W |
| SP-518 | With no condition: a dashed box with the buttons "Condition" and "Group". | C | ST-03 | `KS:699-712` | W |
| SP-519 | Warning icon for a condition that the app does not know: "Unknown condition: {condition}". Tooltip: "Cogwork does not recognize this condition yet. It can still be saved, but it may not match unless the runtime provides it." | C | ST-03 | `KS:253-275` | W |

### Recording a key

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-520 | A click on the key caps starts recording. The row shows an empty mono field with the placeholder "Press shortcut". | C | ST-03 | `KS:905-943` | W |
| SP-521 | The first key press with its modifiers becomes the draft. A press of only a modifier records nothing. The field shows the stored form, such as `mod+shift+k`. | C | ST-03 | `KS:807-833`, `KL:628-684` | W |
| SP-522 | Escape with no modifier cancels the recording. The key caps come back and get focus. | C | ST-03 | `KS:810-827` | W |
| SP-523 | Backspace, Enter and Tab are recorded as keys. Escape with a modifier is recorded as a key. No key clears the field. | C | ST-03 | `KL:640-656`, `KS:755-760` | W |
| SP-524 | Button "Save" left of the field, only when the row has a draft. It is disabled when the key is empty or the `when` text has an error. A draft has no "Cancel" button. | C | ST-03 | `KS:896-904` | W |
| SP-525 | When the field loses focus with no new key, the row goes back to the key caps. | C | ST-03 | `KS:892`, `:939` | W |

### The row menu and the unassigned row

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-526 | Menu item "Unassign" (red), only on a default row. It writes one remove rule. | C | ST-03, SET-12 | `KS:1014`, `:1039-1043` | W |
| SP-527 | Menu item "Reset to default", only on a "Custom" row of a command that has a default. It removes each rule of the person for that command. | C | ST-03, SET-12 | `KS:1013`, `:1034-1038` | W |
| SP-528 | Menu item "Remove" (red), only on a row that is not a default and not unassigned. It removes that one rule. | C | ST-03 | `KS:1016`, `:1044-1048` | W |
| SP-529 | Unassigned row: the muted word "Unassigned" in place of the key caps, the badge "Custom", and the line "No keyboard shortcut assigned. Click Unassigned to set one." Its menu has only "Reset to default". | C | ST-03 | `KS:920-923`, `:1127-1128` | W |
| SP-530 | A click on "Unassigned" starts recording. A new key brings back the default condition. | C | ST-03 | `KS:788-796` | W |

### A conflict

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-531 | Warning triangle left of the row menu, when a different row has the same key and both conditions can be true together. It uses the draft, so it shows before a save. | C | ST-03 | `KL:228-257`, `KS:777-786` | W |
| SP-532 | Tooltip: "Conflicts with {command}." or "Conflicts with {commands}." or "Conflicts with {commands}, and more.", then "The most recent matching binding wins when both conditions can apply." | C | ST-03 | `KS:277-292` | W |
| SP-533 | A conflict does not stop a save. The page has no action that resolves a conflict. | C | ST-03 | `KS:899` | W |

### "Add keybinding"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-534 | Row "New keybinding" above the groups, with the same "When" line. | C | ST-03 | `KS:1399-1434` | W |
| SP-535 | "Command" menu. It opens when the row shows. It has a search field ("Search"), the empty text "No results found.", and one item for each command with its label and its key caps. | C | ST-03 | `KS:1238-1310` | W |
| SP-536 | Key field with the placeholders "Press shortcut" and "Unassigned". It records as a row does. Escape clears the key. | C | ST-03 | `KS:1194-1209`, `:1312-1342` | W |
| SP-537 | Button "Save". It is disabled with no command, no key or a `when` error. A save writes one rule and closes the row. | C | ST-03, SET-12 | `KS:1183`, `:1426-1428` | W |
| SP-538 | X button with the tooltip "Cancel". It closes the row. | C | ST-03 | `KS:1368-1397` | W |
| SP-539 | The four commands with no default ("Thread: Stop", "Thread: Regenerate Title", "Composer: Increase Effort", "Composer: Decrease Effort") show only in the "Command" menu. This row is the only way to give them a key. | C | TC-06, TH-12, MO-03 | `KL:345-367`, `:476-487` | W |

### Project actions

A Project action is a command that a Project gives, such as "run the tests". t3code calls it a project script.

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-540 | Two fixture rows in the group "Project scripts": "Run Script: Dev" (`script.dev.run`) and "Run Script: Test" (`script.test.run`). Each has the badge "Project". | C | PJ-08 | `KL:164-167`, `:590-606` | W |
| SP-541 | The menu of a "Project" row has only "Remove". | C | PJ-08 | `KS:1013-1016` | W |

### The file and the sidebar search

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-542 | Fold "Prototype: the file" at the bottom of the page. Its header shows `keybindings.jsonc` and the number of rules. Its body shows the rules of the person as JSON, read-only. It changes with each action. | C | SET-12 | Cogwork | W |
| SP-543 | The sidebar search has one entry for each command (82 entries). The title is the label. The search terms are the command id and the default keys. | C | ST-03 | `SS:217-231` | W |
| SP-544 | A click on such an entry opens the page, clears the search of the page, and goes to the first row of the command. | C | ST-03 | `KS:1495-1504`, `:1550-1553` | W |

## Different from t3code, on purpose

| ID | What | Reason |
|---|---|---|
| SP-545 | The file holds only the rules of the person. t3code writes each default into the file. | SET-12, ADR 0062. |
| SP-546 | "Reset to default" removes the rules of the person for the command. t3code writes the default key in place of the row. | SET-12: the default is in the code, not in the file. |
| SP-547 | "Remove" on the replacement of a default brings back an "Unassigned" row. In t3code the default is gone until the file is changed by hand. | The remove rule stays in the file. The row gives a way back ("Reset to default"). |
| SP-548 | A saved rule that is equal to a default is not written. It also deletes the remove rule of that default. | SET-12: the file must not hold a default. |
| SP-549 | The button label is "Open keybindings.jsonc". t3code has "Open keybindings.json". | The comment of 2026-12-16 on #1709 changes the file name. |
| SP-550 | The unknown-condition tooltip says "Cogwork". t3code says "T3 Code". | Word rule of the prototype. |
| SP-551 | The condition select does not have `isWeb` and `previewOpen`. | `isWeb` is out (one desktop app). `previewOpen` belongs to the built-in browser (later). `previewFocus` stays, because the default of "Chat: Find" uses it. |
| SP-552 | A `when` text with three parts shows as `a && b && c`. t3code shows `(a && b) && c`. | The same meaning, and the file preview is easier to read. |
| SP-553 | The two fixture Project actions are always in the "Command" menu. t3code lists a `script.*` command only while it has a binding. | After "Remove", the prototype would have no way to bind the action again. |
| SP-554 | A key cap in the "Command" menu shows for each binding that is not unassigned. t3code hides a key cap that a later binding takes, and changes three `composer.send*` key caps with the send shortcut setting. | Not built. It has no effect on the decisions of the page. |
| SP-555 | The recorder reads the key of the event, and the physical key for a chord with Shift or Alt. t3code also reads the keyboard layout map and has a rule for letters that are not Latin. | Not built. A keyboard layout other than US can record a different key. |
| SP-556 | No "Saving" label and no disabled menu during a save. No error toast for a save, a remove or the file. | A change in memory is immediate and cannot fail. |
| SP-557 | No limit on the length of a key (64), of a `when` (256) or on the number of rules (256). | Not built. |
| SP-558 | The file fold stays at the bottom edge of the page while the page scrolls. | The maintainer sees the file change during an action on a row far up the page. |
| SP-559 | The rules go back to the start state when the person leaves the page. | The state is local to the page of the prototype. |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
|---|---|---|
| `composer.dictation` "Composer: Start or Finish Dictation" | Defer | CO-17 |
| `composer.stash` "Composer: Stash" | Defer | CO-16 |
| `preview.find`, `preview.focusUrl`, `preview.refresh`, `preview.resetZoom`, `preview.toggle`, `preview.zoomIn`, `preview.zoomOut` | Defer | BR-01 |
| `composer.host` "Composer: Host" | Reject | RM-04, out |
| `composer.cycleHost` "Composer: Cycle Host" | Reject | RM-04, out |
| `pullRequest.copyNumber` "Pull Request: Copy Number" | Reject | SH-10 (inf.); pull request review in the app is out |
| Header warning "The browser may claim some shortcuts first. The desktop app receives them all." | Reject | Web client is out |
| Note "Connect an environment to change keybindings." and "This connection can view keybindings but cannot change them." | Reject | Remote and multi-user are out |
| Context key `isWeb` | Reject | Web client is out |
| A "reset all" action | Not in t3code | Not added, as the ticket says |
| An action that resolves a conflict | Not in t3code | Not added, as the ticket says |

## Open, for the maintainer

| ID | Question | What the prototype does |
|---|---|---|
| SP-Q500 | What is the form of the rule that removes a default? ADR 0062 says that such a rule exists. It does not give the form. | It writes the key and the command of the default with `when: "false"`, as t3code does for "Unassign". A different form is a `-` before the command id, as VS Code has. |
| SP-Q501 | How many rules does a new key on a default row write? The ticket says one. | It writes two: the remove rule for the old key, then the rule for the new key. One rule is possible only if a rule of the person replaces every default of its command. Then a change to one key of "Chat: New" also removes its second default. |
| SP-Q502 | When does a remove rule show as an "Unassigned" row? t3code has no model, because its file has no remove rule next to a new key. | It shows the row, but not when the next rule in the file is a binding for the same command. That pair is one changed default. |
| SP-Q503 | Does "Reset to default" remove each rule of the command, or only the rule of the row? | It removes each rule of the command. A second key that the person added to the command goes too. |
| SP-Q504 | What is the title of the group "Project scripts", the label "Run Script: {name}" and the badge "Project"? The Cogwork word is "Project action". | It keeps the three t3code texts. |
| SP-Q505 | What is the title of the group "Preview & diff"? With the `preview.*` commands deferred, it holds only "Diff: Toggle". | It keeps "Preview & diff". |
| SP-Q506 | What are the labels "Model Picker: Next Provider" and "Model Picker: Previous Provider"? Cogwork does not use the word "Provider" for a Harness. | It keeps the t3code labels. |
| SP-Q507 | What are the labels "Focus Next Workspace Area", "Focus Previous Workspace Area" and "Composer: Workspace"? Project replaced the word "Workspace". | It keeps the t3code labels. |
| SP-Q508 | What is the label of `thread.copyReference`? The t3code label is "Pull Request: Copy Link or Thread", and the pull request part is out. | It keeps the t3code label. |
| SP-Q509 | Does a desktop app need the second default of "Focus Next Workspace Area" (`mod+f6`) and of "Focus Previous Workspace Area" (`mod+shift+f6`)? t3code has them because a browser can take F6. | It keeps the two defaults. |
| SP-Q510 | Does the "Command" menu list a Project action that has no binding? | It lists the two fixture actions at all times (SP-553). |
| SP-Q511 | Which editor opens `keybindings.jsonc`? t3code uses the preferred editor of the person. | The button shows a status line only. |
| SP-Q512 | Is the file name `keybindings.jsonc` or `keybindings.json`? ADR 0062 says `.json`. The comment on #1709 says `.jsonc`. | It uses `keybindings.jsonc`. |
