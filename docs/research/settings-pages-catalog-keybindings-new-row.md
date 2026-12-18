# Settings pages catalog: Keybindings, "Add keybinding", Project actions and search

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The words and the short names are in `settings-pages-catalog-keybindings.md`.

## Keybindings

### The "New keybinding" row

The row is the only way on the page to give a key to a command that has no row.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-98 | Row "New keybinding", in its own card above the groups and below the toolbar | Title "New keybinding" | Shows after a click on "Add keybinding" (SP-KB-11). It has a light muted background. The search of the page does not hide it. One such row at a time. Controls on the right, in order: the "Command" menu, the conflict warning, the key field, "Save", the X button. | NS-view | ST-03 | `KS:1399-1434` (`N:93-181`; `P:212-223`) | W |
| SP-KB-99 | "When" line of the row | "When", then the condition button with "Always". aria-label "Edit when clause for new keybinding", or "Edit when clause for {label}" after a command is selected | The same line and editor as on a row (file `-when`). It starts with no condition. The choice of a command does not fill it. | NS-rule | ST-03 | `KS:1405-1415` (`N:131-139`) | W |
| SP-KB-100 | "Command" menu: the trigger, an outline small button, 14 rem wide (`Combobox`) | "Command" with no choice, or the label of the selected command (truncated). aria-label "Command" | The menu is open when the row shows, and its search field has focus. A person can change the command after a choice. | NS-view | ST-03, SP-D5 | `KS:1238-1310` (`N:35-67`) | W |
| SP-KB-101 | "Command" menu: the search field at the top of the list | Placeholder and aria-label "Search" | It filters the items. An item matches when the query is in the text "{command id} {label}". The match ignores case and accents. The first match is highlighted, so Enter selects it. | NS-view | ST-03 | `KL:400-406` (`N:56-57`, `:70`; `RS:236-237`) | W |
| SP-KB-102 | "Command" menu: the empty text | "No results found." | Shows when no item matches. | NS-view | ST-03 | `KS:1263-1308` (`N:71`) | W |
| SP-KB-103 | "Command" menu: the list, 24 rem wide, at the end edge of the trigger | One item for each command: the label at the left | The list holds each fixed App command (80), the two fixture Project action commands at all times, and each other command that has a row. Order: by label, alphabetical. Exception: the eight `usage.*` commands keep the order of SP-KB-29, at the place of "Usage: Cost". The first labels are "Appearance: Cycle", "Chat: Find", "Chat: New"; the last is "Usage: Period: 90 days". A choice closes the menu. | NS-list | ST-03, SET-11, PJ-08 | `KL:476-487` (`N:53`, `:72-87`; `RS:253-256`) | W |
| SP-KB-104 | "Command" menu: the key caps of an item, at the right of the item | One key cap for each binding of the command, one below the other, right-aligned. Each holds the full key label: "⌘ N" on macOS, "Ctrl+N" on other systems | A binding shows when it has a known chord and is not "Unassigned". A command with no binding shows no key cap. | NS-view | ST-03 | `KS:1251-1261`, `:1287-1303` (`N:45-50`, `:77-83`) | W |
| SP-KB-105 | "Command" menu: the tooltip of a key cap (the `title` of the element) | The `when` text of that binding | A binding with no condition has no tooltip. | NS-view | ST-03 | `KS:1287-1303` (`N:79`) | W |
| SP-KB-106 | Key field of the row | aria-label "Keybinding for new keybinding", or "Keybinding for {label}". Placeholder "Unassigned" with no key and no recording; "Press shortcut" during a recording | It records as a row does (SP-KB-43 to SP-KB-56). It starts empty and without focus. Escape with no modifier clears the key draft and removes focus from the field. The row stays open. | NS-rule | ST-03, SP-D3 | `KS:1194-1209`, `:1312-1342` (`N:117-125`, `:144-151`) | W |
| SP-KB-107 | Conflict warning of the row, between the "Command" menu and the key field | As SP-KB-68 | Computed as SP-KB-67 from the key draft and the `when` draft, against each row of the page. | NS-view | ST-03 | `KS:1416-1430` (`N:109-113`, `:143`) | W |
| SP-KB-108 | Button "Save", small, primary | "Save" | Always shows. Disabled with no command, with an empty key, or with an error in the `when` text. A click adds one rule at the end of the file (see the file `-file-rules`) and closes the row. The new row shows in its group at its place in the order, with the badge "Custom" or "Project". | NS-rule | ST-03, SET-12 | `KS:1183`, `:1426-1428` (`N:115`, `:152-160`; `P:216-219`) | W |
| SP-KB-109 | X button: ghost, small icon button, last in the row | aria-label "Cancel new keybinding" | Closes the row. The draft is lost with no question. "Add keybinding" is enabled again. Escape does not close the row. | NS-view | ST-03 | `KS:1368-1397` (`N:161-177`) | W |
| SP-KB-110 | Tooltip of the X button, above the button | "Cancel" | Shows on hover and on keyboard focus. | NS-view | ST-03 | `KS:1368-1397` (`N:176`) | W |

### Commands with no default binding

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-111 | Four fixed App commands have no default rule | "Thread: Stop" (`thread.stop`), "Thread: Regenerate Title" (`thread.regenerateTitle`), "Composer: Increase Effort" (`composer.increaseEffort`), "Composer: Decrease Effort" (`composer.decreaseEffort`) | They have no row at the start. They show only in the "Command" menu, with no key cap. After a save of a rule, the command has a "Custom" row in its group; the menu of that row has only "Remove". After "Remove" the row is gone again. | NS-list | TC-06, TH-12, MO-03 | `KL:345-367` (`D:136-216`) | W |

### The Project action rows

A Project action is a command that a Project gives, such as "run the tests". t3code calls it a project script. Its App command id is `script.{id}.run`.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-71 | Fixture row in the group "Project scripts" | Title "Run Script: Dev". Tooltip `script.dev.run`. Badge "Project". Key `Mod+Shift+R`. "When" "Always" | It is a rule of the person from the start of the prototype. A `script.*` command has no default rule, so it has a row only while a rule exists. | NS-rule | PJ-08 | `KL:164-167`, `:590-606` (`D:82`, `:218-221`) | W |
| SP-KB-72 | Fixture row in the group "Project scripts" | Title "Run Script: Test". Tooltip `script.test.run`. Badge "Project". Key `Mod+Alt+T`. "When" "Always" | The same. | NS-rule | PJ-08 | same | W |
| SP-KB-73 | Label rule of a Project action command | "Run Script: {name}" | The name is the id part in title case: a space before each capital letter and in place of each `-` or `_`. `script.build-docs.run` gives "Run Script: Build Docs". | NS-list | PJ-08 | `KL:590-606` (`D:101-125`) | W |
| SP-KB-74 | Behaviour of a "Project" row | — | The key, the "When" line, the recording, "Save" and the conflict warning work as on each other row. The menu has only "Remove". After "Remove" the row is gone, and the command stays in the "Command" menu of "Add keybinding" (SP-KB-103). | NS-rule | PJ-08 | `KS:1013-1016` (`R:232-234`; `RS:253-256`) | W |

### The sidebar search targets

The sidebar search is a part of the frame (SP-FR-39 to SP-FR-63; the entries of a page layout are SP-FR-55). This section lists only what the Keybindings page gives it.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-112 | One search entry for each App command: 82 entries (80 fixed commands and the 2 fixture Project actions) | Title: the label of the command. Second line: "Keybindings › {group title}", such as "Keybindings › Navigation" | Search terms: the command id and each default key text of the command, with a space between them, such as `chat.new Mod+N Mod+Shift+O`. The key text is the library form, not the key label: "mod+k" finds the entry and "⌘K" does not. A command with no default has only its id as a term. The entries do not change with the rules of the person. | NS-list | ST-03 | `SS:217-231` (`D:255-271`; `settings-prototype-search.ts`) | W |
| SP-KB-113 | A click on such an entry, for a command that has a row | — | The Keybindings page opens. The search field of the page is cleared, so the row is not hidden. The first row of the command scrolls to the centre and gets focus (SP-KB-37). | NS-view | ST-03 | `KS:1495-1504`, `:1550-1553` (`P:155-159`) | W |
| SP-KB-114 | A click on such an entry, for a command that has no row | — | The page opens and its search field is cleared. Nothing scrolls. This applies to the four commands of SP-KB-111, to a Project action after "Remove", and to a command whose each row is gone. t3code goes to the top of the page. | NS-view | ST-03 | `SS:229` (`P:155-159`) | S |
| SP-KB-115 | The page has no entry of its own in the sidebar search, and no entry for a group | — | t3code has one entry "Keybindings" with the search terms "keyboard shortcuts hotkeys commands bindings json". See SP-KB-215. | NS-view | ST-03 | `SS:1131-1136` (`D:261-271`) | S |

### The fold "Prototype: the file"

**This fold is not part of the product. Do not build it.** It lets a person see what each action writes.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-116 | Fold at the bottom of the page: a closed bar with an arrow icon | "Prototype: the file", and at the right in a mono font "keybindings.jsonc · {n} rules" ("1 rule" for one) | It stays at the bottom edge of the page while the page scrolls. A click opens and closes it; the arrow turns. Start: "keybindings.jsonc · 2 rules". | NS-view | SET-12 | Cogwork (`P:119-147`) | W |
| SP-KB-117 | Body of the fold | The rules of the person as JSON, with 2 spaces of indent. aria-label "keybindings.jsonc, read-only" | Read-only, mono font, at most 16 rem high, then it scrolls. It changes with each action. It shows no comment and no default rule. | NS-view | SET-12 | Cogwork (`P:136-142`) | W |
