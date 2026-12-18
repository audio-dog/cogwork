# Settings pages catalog: Projects, the section "Actions"

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` explains the columns. The editor dialog is in `settings-pages-catalog-projects-action-editor.md`.

An **action** is a command of a Project that a person runs from the top bar or with a shortcut, or that Cogwork runs when a worktree is made or a thread settles. The actions are one list. The machine has a list, and a Project can have its own list. The list of a Project replaces the list of the machine: the two lists do not merge (PF-10). The list is one setting (PF-10; ADR 0069 amends ADR 0062): see SP-PR-61 and SP-PR-207.

`S/` = `.repos/t3code/apps/web/src/components/settings/`. Prototype files: `projects-actions` = `settings-prototype-page-projects-actions.tsx`, `projects-state` = `settings-prototype-page-projects-state.ts`.

## Projects

### Actions

The section shows in the two states of the page. With "All projects" it edits the list of the machine. With a Project it edits the list of the Project.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-60 | Section heading | "Actions" | — | not a setting | PJ-08 | `S/ProjectActionsSettings.tsx:40-219` (projects-actions) | W |
| SP-PR-61 | Header row "Actions" | Title: "Actions". Description: "Commands that run in this project's checkout or its worktree, with optional shortcuts." | The first row of the section. The same words in the two states. At the right: the import menu button (when it shows), then "Add action". | One setting whose value is a list (PF-10, ADR 0069). Working key name: `project.actions`. Default: an empty list. Scope `machine+Project`. The Project file holds the same key as an Offer: its actions never run, a person imports them (PF-09). t3code key: `defaultProjectScripts`. The prototype keeps the lists in memory with no key. | PJ-08, PF-10 | `S/ProjectActionsSettings.tsx:120-183` (projects-actions) | W |
| SP-PR-62 | Which list shows | none | "All projects": the list of the machine. A Project with its own list: that list. A Project with no list of its own: the list of the machine. The first change with a Project selected (add, edit, import, delete) copies the list that shows, with the change, into the list of the Project. | as SP-PR-61 | PF-10 | `S/useProjectScriptSettings.ts` (projects-actions) | W |
| SP-PR-63 | Reset button of the header row | Tooltip: "Reset to inherited value". Aria label: "Reset Actions to default". | The button of SP-FR-109 with the words of SP-FR-111 (SP-D15). It shows only when a Project is selected and the Project has its own list. A click removes the list of the Project, and the list of the machine shows again. No confirmation. With "All projects" no reset button shows. | as SP-PR-61 | PF-10 | same (projects-actions) | W |
| SP-PR-64 | Button "Add action" | "Add action", with a plus icon | A very small outline button. It opens the editor with empty fields (SP-PR-90). | as SP-PR-61 | PJ-08 | `S/ProjectActionsSettings.tsx:120-183` (projects-actions) | W |
| SP-PR-65 | One row for each action | See SP-PR-66 to SP-PR-73 | A compact row (padding 2), in the order of the list. A new action goes to the end. The row is not a button: only the edit button opens the editor. | as SP-PR-61 | PJ-08 | `S/ProjectActionsList.tsx:28-76` (projects-actions) | W |
| SP-PR-66 | Icon of the action, at the start of the title | none | The icon of the action (SP-PR-96), size 4, muted. | as SP-PR-61 | PJ-08 | same | W |
| SP-PR-67 | Name of the action | The name | It truncates with an ellipsis. | as SP-PR-61 | PJ-08 | same | W |
| SP-PR-68 | Badge "setup" | "setup" | A very small outline badge after the name. It shows when "Run automatically on worktree creation" is on. | as SP-PR-61 | PJ-08 | `S/ProjectActionsList.tsx:38-52` (projects-actions) | W |
| SP-PR-69 | Badge "on settle" | "on settle" | It shows when "Run in the thread's worktree when the thread settles" is on. | as SP-PR-61 | PJ-08 | same | W |
| SP-PR-70 | Badge "preview" | "preview" | It shows when the action has a preview URL. | as SP-PR-61 | PJ-08, A2 | same | W |
| SP-PR-71 | Command of the action, below the name | The command text | A code font, one line, truncated. | as SP-PR-61 | PJ-08 | same | W |
| SP-PR-72 | Shortcut of the action, at the right | The stored key text, for example "mod+shift+t" | Very small, muted. It shows only when the action has a shortcut. The prototype shows the raw text. | as SP-PR-61 | PJ-08 | same | W; S for the form: see SP-PR-209. |
| SP-PR-73 | Edit button of an action row | Aria label: "Edit {name}". A gear icon. | A very small ghost icon button at the end of the row. It is not visible until the pointer is on the row or the focus is inside the row. On a touch device it always shows. It opens the editor with the values of the action. | as SP-PR-61 | PJ-08 | same | W |
| SP-PR-74 | Empty state of the list | "No actions configured." | Small, muted, in place of the rows. | not a setting | PJ-08 | `S/ProjectActionsList.tsx:22-27` (projects-actions) | W |
| SP-PR-75 | The actions of the machine at the start (a fixture) | "Test" (`pnpm test`, test icon, shortcut "mod+shift+t"), "Lint" (`pnpm lint`, lint icon) | No Project has its own list at the start. | not a setting: fixture | PJ-08 | Cogwork (projects-state) | S |

### The import menu

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-76 | Menu button "Import scripts" | "Import scripts", with a chevron-down icon | A very small ghost button, before "Add action". Its element id is `import-scripts`. | not a setting | PF-09, PF-14, PJ-09 | `S/ProjectActionsSettings.tsx:79-171` (projects-actions) | W |
| SP-PR-77 | When the button shows | none | All of these are true: a Project is selected; the Project has a Project file; the file parses; the file declares one action or more that the list on the screen does not have. If not, the button is not there (it is not disabled). It never shows with "All projects". | not a setting | PF-09, PJ-09 | same | W |
| SP-PR-78 | When the list "has" an action of the file | none | An action of the list has the same command text, or the same name (the name compare ignores case). So "test" of the file does not show when the list has "Test". | not a setting | PF-09 | same | W |
| SP-PR-79 | The menu | none | A dropdown menu aligned to the end of the button. Width 80, and never wider than the window minus 2rem. | not a setting | PF-09 | same | W |
| SP-PR-80 | Label at the top of the menu | "Import from .cogwork/settings.jsonc" | The label of the first group. | not a setting | PF-09 | same | W |
| SP-PR-81 | Text below the label | "Add actions declared by this project without editing them first." | Small, muted. Not an item. | not a setting | PF-09 | same | W |
| SP-PR-82 | Separator | none | A line between the text and the items. | not a setting | PF-09 | same | W |
| SP-PR-83 | One menu item for each action that the list does not have | Line 1: the name. Line 2: the command. | The icon of the action (the play icon when the file gives none), size 4. The name in medium weight. The command in a code font, muted. Each line truncates. | not a setting | PF-09, PF-14 | same | W |
| SP-PR-84 | A click on an item | none | The action is copied to the end of the list at once. No editor opens and no confirmation shows. The copy has no link to the file: a later change of the file does not change it. The copy takes the name, the command, the icon, "Run automatically on worktree creation", "Run in the thread's worktree…", "Stop this action…" and the preview URL. "Wait for it to finish…" is on only when the file has `runOnWorktreeCreate: true` and `async: false`. The shortcut is empty. The menu closes. The item is not in the menu the next time. When no item is left, the button hides. With a Project selected, the copy makes the list of the Project (SP-PR-62). | as SP-PR-61 | PF-09, PF-14 | same | W |
| SP-PR-85 | The actions of the Project files (a fixture) | cogwork: "Install" (`pnpm install --frozen-lockfile`, setup, waits), "test" (`pnpm vitest run`), "Storybook" (`pnpm --filter @cogwork/ui storybook`, preview URL `http://localhost:6006`), "Clean" (`pnpm clean`, on settle, stops on settle). billing-api: "Migrate" (`make migrate`, setup). docs-site: no file. | For cogwork the menu shows "Install", "Storybook" and "Clean". | not a setting: fixture | PF-09 | Cogwork (projects-state) | S |

### Rows about the Project file

The two kinds of row show after the list of actions, only when a Project is selected. They are in the warning colour. They have no control. To see them in the prototype: select billing-api (it has a key that the file cannot hold), or break its file with the prototype bar.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-86 | Row for a Project file that does not parse | Title: ".cogwork/settings.jsonc is invalid". Description: "A .cogwork/settings.jsonc exists in this project but fails to parse, so every action and icon it declares is ignored. Check the JSON syntax and icon values." | One row. It shows when the Project file has a parse error. | not a setting: a state of the Project file | PJ-09, PF-16 | `S/ProjectActionsSettings.tsx:197-203` (projects-actions) | W |
| SP-PR-87 | The import menu when the Project file does not parse | none | The button "Import scripts" hides, because the actions of the file are ignored. | not a setting | PF-16 | same | W |
| SP-PR-88 | Row for a key that the Project file cannot hold | Title: ".cogwork/settings.jsonc cannot hold `{key}`" (the key in a code font). Description: "Cogwork ignores this key. The other keys of the file apply." | One row for each such key. A key is refused when the setting is for the machine only, or when the setting is "Permissions" (`threads.permissions`). The other keys of the file still apply. A key that Cogwork does not know and a value that is not valid get no row here. The banner of problems (SP-FR-144) lists all four kinds, also the two of this section, so a parse error and a key that the file cannot hold show two times on this page. The rule of the build for "cannot hold" is narrower than the rule of the prototype (SP-PR-268). | not a setting: a state of the Project file | PF-16, PF-04, SP-D16 | Cogwork (projects-actions) | W |
| SP-PR-89 | Place of these rows | none | In the section "Actions", after the last action row, in the same bordered group. The parse row is first. | not a setting | PF-16 | same | W |
