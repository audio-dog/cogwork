# Settings pages catalog: Keybindings

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This catalog has nine files:

| File | Content |
| --- | --- |
| `settings-pages-catalog-keybindings.md` (this file) | Words, the page header, the toolbar, the page states, the groups |
| `settings-pages-catalog-keybindings-rows.md` | A row, the key at rest, recording a key, the draft, the row menu, the "Unassigned" row, the conflict warning |
| `settings-pages-catalog-keybindings-when.md` | The "When" line and the "When" editor |
| `settings-pages-catalog-keybindings-new-row.md` | The "New keybinding" row, the "Command" menu, the commands with no default, the Project action rows, the sidebar search targets, the fold "Prototype: the file" |
| `settings-pages-catalog-keybindings-file-rules.md` | The rules that an action writes to `keybindings.jsonc` |
| `settings-pages-catalog-keybindings-build.md` | Section 2: the build must also make |
| `settings-pages-catalog-keybindings-decisions.md` | Sections 3, 4 and 5, and "Still open" |
| `settings-pages-catalog-keybindings-commands.md` | The table of each App command, and the command ids of t3code that are left out |
| `settings-pages-catalog-keybindings-audit-additions.md` | The rows that the audit of 2026-12-18 added (SP-KB-321 and higher), and the check against ADR 0062 |

`SP-FR-n` is a row of the frame catalog (`settings-pages-catalog-frame*.md`). The words of the frame are set A (SP-D15), and a file problem shows as a banner on the page and as warning text at the row (SP-D16). This part has no row for a rejected variant.

## Words used in these files

- **App command**: an action of the app window that has an id, such as `sidebar.toggle`.
- **Chord**: one key with its modifier keys, such as Command+Shift+K. One chord is one key press.
- **Key text**: the text of a chord in the form of the library, such as `Mod+Shift+K`. `Mod` is Command on macOS and Control on other systems.
- **Keybinding rule** (rule): one entry `{ key, command, when }`. A **default rule** is in the code. A **rule of the person** is in `keybindings.jsonc`.
- **Remove rule**: a rule of the person with `when: "false"` that removes one default rule.
- **Context key**: a name in a `when` condition that is true or false at a moment, such as `terminalFocus`.
- **The library**: TanStack Hotkeys, `@tanstack/hotkeys` and `@tanstack/react-hotkeys`, version 1.0.0 exactly (SP-D3).
- **Draft**: a change in a row that is not saved.

Short names in the column "Setting" (no item on this page is a setting with a Setting definition):

- **NS-rule**: not a setting. It is a rule of the person in `keybindings.jsonc`, for the machine only.
- **NS-list**: not a setting. It is the list of App commands and default rules in the code.
- **NS-view**: not a setting. It is state of the window. Nothing stores it.

Short names in the column "Source":

- t3code, in `apps/web/src/components/settings/`: `KS` = `KeybindingsSettings.tsx`, `KL` = `KeybindingsSettings.logic.ts`, `SS` = `settingsSearch.ts`, `SSS` = `SettingsScopeSentence.tsx`.
- Prototype, each with the prefix `settings-prototype-page-keybindings`: `P` = `.tsx`, `R` = `-row.tsx`, `RS` = `-rows.ts`, `WE` = `-when-editor.tsx`, `W` = `-when.ts`, `N` = `-new-row.tsx`, `D` = `-data.ts`, `T` = `-hotkeys.test.tsx`. Frame files have their full name.

Facts for the full page:

- A change on a row is not saved automatically. Each change needs the "Save" button of its row. A menu action ("Unassign", "Reset to default", "Remove") applies immediately.
- No action has a confirmation dialog.
- The page has no "reset all" action and no action that resolves a conflict.
- Each key text on the page comes from the library: the text in a field, in a rule and in the file is `Mod+Shift+K`; the key caps come from `formatForDisplay`.

## Keybindings

### Page header

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-1 | Page title, heading level 1, at the top of the main view (SP-FR-64; sidebar entry SP-FR-25) | "Keybindings" | Large semibold text, one line, truncated. The main view has no header bar and no breadcrumb (SP-D8). The page has no description line. | NS-view | ST-03, SP-D8 | `SS:110` (`settings-prototype-layout.tsx:277-293`) | W |
| SP-KB-2 | Sentence below the title (SP-FR-67) | "Applying settings for" | Muted small text. The Project picker (SP-KB-3) follows it on the same line. The line wraps when narrow. | NS-view | SP-D2, SP-D15 | `SSS:107` (`settings-prototype-project-selector.tsx:58-69`) | W |
| SP-KB-3 | Project picker: a small outline button after the sentence (SP-FR-70) | "All projects", or the name of the Project. aria-label: "Project scope: All projects" or "Project scope: {name}" | A folder icon shows before a Project name, not before "All projects". A chevron shows after the label. The label truncates; the button is at most 18 rem wide. Default: "All projects". The choice is the same choice that the other pages with a picker use (SP-FR-75). | NS-view | SP-D2, SP-D15 | `SSS` (`settings-prototype-project-selector.tsx:19-56`) | W |
| SP-KB-4 | Menu of the picker (SP-FR-71, SP-FR-72): radio item for all Projects | "All projects" | First item. A separator follows it. The menu is 18 rem wide and opens at the start edge of the button. | NS-view | SP-D2, SP-D5 | `SSS` (same file) | W |
| SP-KB-5 | Menu of the picker (SP-FR-73): one radio item for each Project | The name of the Project. Fixtures: "cogwork", "docs-site", "billing-api" | A folder icon before the name. The name truncates. | NS-view | SP-D2 | `SSS` (same file) | W |
| SP-KB-6 | Effect of a Project choice on this page | — | **The choice changes no value on this page** (SP-D2): keybindings are for the machine only. No Project has keybindings of its own: no file of a Project holds a Keybinding rule, and no row, badge or action on this page is for one Project. The same rules, rows, badges and `script.*` rows show for each choice. In the prototype the page is made again (a "remount") when the choice changes: the search text clears, the "New keybinding" row closes, each draft is lost, and the rules go back to the two fixture rules. **The build must not do this.** In the build a Project choice keeps the search text, each draft, the open "New keybinding" row and the scroll position, and the rules come from the file. | NS-view | SP-D2, SET-12 | Cogwork (`settings-prototype-page-registry.tsx:61`) | S |

### Toolbar

The toolbar is one card with one line: the search field, then "Add keybinding", then the file button. The card has no title.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-7 | Search field with a search icon at its start. Component: `InputGroup` of `@cogwork/ui` (SP-D5) | Placeholder and aria-label: "Search keybindings" | Role `searchbox`. On a narrow page it takes the full line and the buttons go below it. On a wide page it takes the space that the buttons leave. It filters the rows while the person types; the list updates as a deferred value, so typing stays fast. The "New keybinding" row is not filtered. | NS-view | ST-03, SP-D5 | `KS:120-158` (`P:36-63`) | W |
| SP-KB-8 | Search: the matching rule | — | A row matches when the query is in one of six texts of the row: the command id; the label; the key text (`Mod+K`); the key label of this system ("⌘ K" on macOS, "Ctrl+K" on other systems); the `when` text; the source word ("Default", "Custom" or "Project"). The full query must be in one text: the query is not split into words. The match ignores case and accents, and it ignores spaces at the two ends of the query. An "Unassigned" row has the `when` text `false` and the key text of its default. A group with no match does not show. | NS-view | ST-03 | `KL:395-428` (`RS:228-251`) | W |
| SP-KB-9 | Search: the Escape key, with text in the field | — | Escape with no modifier clears the text. The key event stops there: no other handler of the app gets it, so Settings does not close. | NS-view | ST-03 | `KS:143-151` (`P:48-57`) | W |
| SP-KB-10 | Search: the Escape key, with no text in the field | — | Escape with no modifier removes focus from the field. The event continues to the other handlers of the app. A held Escape (a repeat event) does not remove focus. | NS-view | ST-03 | `KS:143-151` (`P:51-54`) | W |
| SP-KB-11 | Button "Add keybinding", outline, with a plus icon | "Add keybinding" | It shows the row "New keybinding" above the groups (see the file `-new-row`). It is disabled while that row is open. | NS-view | ST-03 | `KS:1706-1714` (`P:177-185`) | W |
| SP-KB-12 | Icon button with a file icon, outline, last in the toolbar | aria-label "Open keybindings.jsonc" | The prototype opens no file. It shows the status line SP-KB-14. The build must open the file `keybindings.jsonc` of the Data folder in an editor. See SP-KB-203 and "Still open". | NS-view | ST-32, SET-12 | `KS:1715-1733` (`P:186-201`) | S |
| SP-KB-13 | Tooltip of the file button, above the button | "Open keybindings.jsonc" | Shows on hover and on keyboard focus. | NS-view | ST-32 | `KS:1715-1733` (`P:200`) | W |
| SP-KB-14 | Status line below the toolbar card | "Opened keybindings.jsonc" | Small muted text with the role `status`. It shows after the first click on the file button and stays. Each click makes the line again, so a screen reader says it again. It is a stand-in of the prototype: the build shows no such line when the file opens. | NS-view | ST-32 | Cogwork (`P:204-208`) | S |

### Page states

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-15 | Loading state: two skeleton blocks in place of the groups | No words | Each block is a short bar (the place of a group title) above a tall rounded block (24 rem, then 18 rem). The blocks are hidden from a screen reader. In the prototype they show for the first paint only, because the list renders as a deferred value. The toolbar and the "New keybinding" row show during this state. | NS-view | ST-03 | `KS:1460-1473` (`P:65-78`, `:160`) | W |
| SP-KB-16 | Empty state of the search: one card in place of the groups | "No keybindings match your search." | Shows when the search gives no row. Component: `Empty` of `@cogwork/ui`. | NS-view | ST-03, SP-D5 | `KS:1768-1772` (`P:99-109`) | W |
| SP-KB-17 | Layout of the page | — | One column, at most 56 rem wide, in the centre of the main view. The main view scrolls; the sidebar does not. Order: header, the problems banner of the frame (SP-FR-144, SP-D16; when a file has a problem), toolbar, status line, "New keybinding" row, groups. | NS-view | SP-D8 | Cogwork (`settings-prototype-layout.tsx:295-305`) | W |

### Groups and their order

A group is a section: a title (heading level 2) above one card that holds the rows of the group, with a line between two rows.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-KB-18 | Group 1 | "Navigation" | Commands whose id starts with `navigation.`, `sidebar.`, `rightPanel.`, `commandPalette.`, `filePicker.`, `projectSearch.` or `editor.`. | NS-list | ST-03 | `KL:265-317` (`D:225-241`) | W |
| SP-KB-19 | Group 2 | "Threads" | Prefixes `thread.`, `chat.`, `pullRequest.`. | NS-list | ST-03 | same | W |
| SP-KB-20 | Group 3 | "Composer" | Prefixes `composer.`, `modelPicker.`. | NS-list | ST-03 | same | W |
| SP-KB-21 | Group 4 | "Terminal" | Prefix `terminal.`. | NS-list | ST-03 | same | W |
| SP-KB-22 | Group 5 | "Preview & diff" | Prefixes `preview.`, `diff.`. It holds one row now ("Diff: Toggle"). | NS-list | ST-03 | same | W |
| SP-KB-23 | Group 6 | "Appearance" | Prefixes `theme.`, `appearance.`, `themeEditor.`. | NS-list | ST-03 | same | W |
| SP-KB-24 | Group 7 | "Project scripts" | Prefix `script.`: the Project action commands. | NS-list | ST-03, PJ-08 | same | W |
| SP-KB-25 | Group 8 | "Other" | Each other prefix. Now: `threadPanel.`, `usage.`, `view.`, `workspace.`. | NS-list | ST-03 | same | W |
| SP-KB-26 | Rule: the group of a command | — | The group comes from the text before the first `.` of the command id. `threadPanel.toggle` is in "Other", and `rightPanel.*` is in "Navigation". | NS-list | ST-03 | `KL:265-301` (`D:247-250`) | W |
| SP-KB-27 | Rule: a group with no row | — | The group does not show. This applies with a search and without one. A group has no description line, no header action and no count. | NS-view | ST-03 | `KS:1442-1458` (`P:89-98`) | W |
| SP-KB-28 | Rule: one binding is one row | — | A command with two bindings has two rows with the same title, one below the other. A command with no binding has no row. A row is identified by its command, its key text and its `when` text. | NS-list | ST-03 | `KL:224-226`, `:345-367` (`RS:84-135`) | W |
| SP-KB-29 | Rule: the order of the rows in a group | — | By command id (text compare), then by key text. Exception: the eight `usage.*` commands keep this fixed order: `usage.open`, `usage.cost`, `usage.tokens`, `usage.limits`, `usage.period.day`, `usage.period.week`, `usage.period.month`, `usage.period.quarter`. A row of the person takes its place by the same rule; it does not go to the end. | NS-list | ST-03 | `KL:31-52`, `:386-390` (`RS:74-82`, `:131-134`; `D:90-99`) | W |
| SP-KB-30 | Start state of the prototype | — | 83 default rows and 2 fixture rows of the person: 85 rows. The file `-commands` lists each one. | NS-list | ST-03 | Cogwork (`D:136-221`) | W |
