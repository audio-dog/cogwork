# Catalog of the Settings pages prototype: Projects

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The rows for the Archive page, the differences from t3code, the rows left out and the open questions are in `settings-pages-prototype-catalog-projects-archive.md`.

How to read the tables:

- **Sys.** C = chat only. S = shared by the chat and the AFK system (the system that runs Work items with no person present). A = AFK only.
- **Source.** A path in `.repos/t3code/apps/web/src/components/`. `settings/` is the folder of the Settings pages of t3code. "Cogwork" = t3code does not have the item.
- **State.** W = the control works in the prototype. S = shown only.
- **Project file.** The file `.cogwork/settings.jsonc` in the Project folder. It is the `t3.json` of t3code.
- **Source mark.** The small icon next to a row title that shows where the value comes from (the Project, the Project file, the machine, or the default).
- **Prototype option.** A control that is only in the prototype. It lets the maintainer compare two forms or see a state.

## Projects

### Above the page, and with "All projects" selected

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-250 | A strip above the page: "Import projects and their threads", with the button "Open". | C | PJ-12 | `settings/ProjectsSettings.tsx:45-57` | S |
| SP-251 | With "All projects" selected, the page shows the section "Actions" for the machine list (SP-262 to SP-275). | S | PJ-08 | `settings/ProjectsSettings.tsx:66-75` | W |
| SP-252 | Below it, the text "Choose a project to manage its name, icon, repositories and actions." | C | — | `settings/ProjectsSettings.tsx:70-75` | S |

### Project (the section title is hidden)

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-253 | With a Project selected, the first item is an alert: "Can't find a setting? Keep this project picked above and hop to any other settings page." | C | — | `settings/ProjectSettingsPanel.tsx:546-555` | S |
| SP-254 | "Name". Text: "The shared name for this project group in the sidebar and thread lists." A text input (aria label "Project name"). It saves when focus leaves it or on Enter. | S | PJ-14 | `settings/ProjectSettingsPanel.tsx:564-603` | W |
| SP-255 | "Project icon". The description is the current icon: "Automatic", `name · color`, `text · color`, the emoji, or the file path. A preview of the icon. A reset button when the icon is not the default. | C | PJ-07, PF-19 | `settings/ProjectSettingsPanel.tsx:604-649` | W |
| SP-256 | Button "Choose icon". It opens the dialog "Choose project icon": "Choose an icon, emoji, or monogram." Tabs "Icons", "Emoji", "Monogram". "Color" with 18 colours. Search "Search all icons", empty text "No icons found." "Letters" with "One or two letters or numbers." "Or paste any emoji" with the placeholder "Paste an emoji". Buttons "Cancel", "Save icon". | C | PJ-07 | `settings/ProjectIconPickerDialog.tsx:120-294` | W |
| SP-257 | Button "Choose file". It opens a file picker: search "Search image files…", a list of image files, "Select icon ↵", "Open in Finder", "Close". | C | PJ-07 | `settings/ProjectFaviconPickerDialog.tsx:102-140` | W |
| SP-258 | "Pin". Text: "Pinned projects come first in project pickers." A switch. | C | PJ-06 | `settings/ProjectSettingsPanel.tsx:652-668` | W |
| SP-259 | "Archive". Button "Archive" with "Hides the project from project pickers. Threads and files are kept.", or button "Unarchive" with "Hidden from project pickers. Threads and files are kept." | C | PJ-06 | `settings/ProjectSettingsPanel.tsx:669-695` | W |

### New threads

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-260 | "Model". Text: "Model for new threads in this project." The model select and the effort select of the Threads page. The row has a source mark and a reset button. | S | MO-01, PJ-10 | `settings/ProjectDefaultsSettings.tsx:139-221` | W |
| SP-261 | "Workspace". Text: "Where new threads in this project start." A select: "Current checkout", "New worktree". The row has a source mark. | S | GI-01, PJ-10, PF-05 | `settings/ProjectDefaultsSettings.tsx:222-268` | W |

### Actions

An action is a command of the Project that a person or the system runs. The list of a Project replaces the list of the machine.

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-262 | "Actions". Text: "Commands that run in this project's checkout or its worktree, with optional shortcuts." | S | PJ-08, PF-10 | `settings/ProjectActionsSettings.tsx:120-183` | W |
| SP-263 | A reset button on "Actions" when the Project has its own list. It puts the machine list back. | S | PF-10 | same lines | W |
| SP-264 | Button "Add action". It opens the editor (SP-270). | S | PJ-08 | same lines | W |
| SP-265 | Menu button "Import scripts" with a chevron. It shows only when the Project file has an action that the person does not have. The person has an action when one of the list has the same command, or the same name (the compare ignores case). | S | PF-09, PF-14, PJ-09 | `settings/ProjectActionsSettings.tsx:79-171` | W |
| SP-266 | In the menu: the group label "Import from .cogwork/settings.jsonc", the text "Add actions declared by this project without editing them first.", a separator, then one item for each action: icon, name, and command in a code font. A click copies the action into the list at once, with no editor and no link to the file. | S | PF-09, PF-14 | same lines | W |
| SP-267 | One row for each action: icon, name, the badges "setup" / "on settle" / "preview", the command in a code font, and the shortcut. | S | PJ-08 | `settings/ProjectActionsList.tsx:28-76` | W |
| SP-268 | On each action row, an icon button (aria label "Edit {name}") that shows on hover or focus. It opens the editor. | S | PJ-08 | same lines | W |
| SP-269 | The empty state of the list: "No actions configured." | S | PJ-08 | `settings/ProjectActionsList.tsx:22-27` | S |
| SP-270 | Editor dialog "Add Action" or "Edit Action": "Actions are project-scoped commands you can run from the top bar or keybindings." Field "Name" (placeholder "Test") with an icon button "Choose icon": "Play", "Test", "Lint", "Configure", "Build", "Debug". Field "Command" (placeholder `bun test`). Buttons "Cancel" and "Save action" or "Save changes". Errors: "Name is required.", "Command is required." | S | PJ-08 | `projectScriptEditor.tsx:152-640` | W |
| SP-271 | In the editor, field "Keybinding" (placeholder "Press shortcut"). It records the keys that the person presses. Backspace clears it. Help: "Press a shortcut. Use `Backspace` to clear. Projects using the same action share its shortcut." | C | PJ-08 | same file | W |
| SP-272 | In the editor, field "Preview URL (optional)" (placeholder `http://localhost:5173`). Help: "Open this URL in your browser when this action runs." | C | PJ-08, A2 | same file | W |
| SP-273 | In the editor, four switches: "Run automatically on worktree creation", "Wait for it to finish before the agent starts" (dimmed when the first is off), "Run in the thread's worktree when the thread settles", "Stop this action when the thread settles". | S | PJ-08 | same file | W |
| SP-274 | In the editor, button "Delete" (only for an action that exists). It asks: `Delete action "{name}"?`, "This action cannot be undone.", "Cancel", "Delete action". | S | PJ-08 | same file | W |
| SP-275 | A row in the warning colour when the Project file does not parse: ".cogwork/settings.jsonc is invalid", "A .cogwork/settings.jsonc exists in this project but fails to parse, so every action and icon it declares is ignored. Check the JSON syntax and icon values." The import menu hides. To see it: select billing-api and use the prototype bar. | S | PJ-09, PF-16 | `settings/ProjectActionsSettings.tsx:197-203` | W |
| SP-276 | One row in the warning colour for each key that the Project file cannot hold: ".cogwork/settings.jsonc cannot hold `<key>`", "Cogwork ignores this key. The other keys of the file apply." To see it: select billing-api. | S | PF-16 | Cogwork | W |

### Repositories

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-277 | A header row: "Project folder", with the folder path. | S | PJ-05 | `settings/ProjectRepositoriesSettings.tsx:147-161` | S |
| SP-278 | Button "Add folder" on the header row. It is off at 128 Repositories. It opens the dialog "Add folder": "Track a repository or folder anywhere on this machine." "Folder path" (placeholder `/path/to/repository`), a list of folders with "..", buttons "Cancel" and "Add folder". | S | PJ-05, PM-18, PM-19 | `settings/ProjectRepositoriesSettings.tsx:258-388` | W |
| SP-279 | In the dialog, for a path inside the Project folder: "An External folder cannot be inside the Project folder." "Add folder" is off. An External folder is a folder outside the Project folder that the person adds. | S | PM-19 | Cogwork | W |
| SP-280 | One row for each Repository: name, a badge "Git repository", "Folder" or "Missing" (warning colour), and the path in a code font. | S | PJ-05 | `settings/ProjectRepositoriesSettings.tsx:171-204` | S |
| SP-281 | Button "Remove" (aria label "Remove {name} from the project") on each row. A Repository that Cogwork found inside the Project folder has no button. | S | PJ-05, PM-19 | same lines | W |
| SP-282 | A switch "Ignore" on each Repository row. It is the setting `repository.<path>.ignored`. The row has a source mark and a reset button. The source can be "Project file". The person can change the value, and the app stores it for the Project. | S | PM-20, PF-08 | Cogwork | W |
| SP-283 | One row for each suggestion: name, badge "In workspace file", path, button "Add" (aria label "Add {name} to the project"). | S | PJ-05, PM-18 | `settings/ProjectRepositoriesSettings.tsx:206-235` | W |
| SP-284 | The empty state: "Repositories inside this folder are part of the project as soon as they are there. Add a folder to bring in one from somewhere else." To see it: select docs-site. | S | PJ-05 | `settings/ProjectRepositoriesSettings.tsx:162-169` | S |
| SP-285 | Prototype option, last row: ".cogwork/settings.jsonc sets `repository.<path>.ignored` to true." with a switch. It writes the key into the Project file, so SP-282 shows the source "Project file". | S | PF-08 | Cogwork | W |

### Worktree layout

The section shows only when the Project file declares a command. cogwork declares two. billing-api declares one. docs-site declares none.

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-286 | Prototype option at the top of the section: "Badge and button (t3code)", "Switch (ticket)", "Load error". It changes the form of the command rows. | S | PF-11 | Cogwork | W |
| SP-287 | The section text: "This project's `.cogwork/settings.jsonc` sets up worktree threads with its own commands. They run on this machine with your permissions, and only as approved here: a command whose text changes needs approval again." | S | GI-10, PF-14 | `settings/ProjectWorktreeLayoutSettings.tsx:121-125` | S |
| SP-288 | Form "Badge and button": "Create command" and "Remove command". Each has a badge "Approved" or "Needs approval", a description ("Runs when a worktree thread starts, and when its folder is restored" / "Runs when a thread's worktree is removed"), and the exact command in a `pre` block. | S | GI-10, PF-11 | `settings/ProjectWorktreeLayoutSettings.tsx:133-181` | S |
| SP-289 | In that form, the button "Approve" or "Revoke" on each row. The approval is for the exact text of the command. | S | GI-10, PF-11, PF-12 | same lines | W |
| SP-290 | Form "Switch": each row has a switch (aria label "Turn on the {kind} command") and no badge. When a switch is off, a status line shows: "Off: Cogwork makes no worktree folder, and a Work item waits." or "Off: Cogwork removes the worktrees itself." The section text ends "…and only when turned on here: a command whose text changes is off until you turn it on again." | S | PF-11, PF-15 | Cogwork (the ticket) | W |
| SP-291 | Form "Load error": the row "Could not load the worktree layout commands" with the button "Retry". | S | GI-10 | `settings/ProjectWorktreeLayoutSettings.tsx:77-91` | S |
| SP-292 | Button "Prototype: show the prompt". It opens the approval prompt, which in the app shows when a person starts a worktree thread that needs a command that is not approved. | S | PF-14 | Cogwork | W |
| SP-293 | The approval prompt, an alert dialog. Title: "Let this project run its worktree commands?" Text: "{Project} sets up worktree threads with its own commands from `.cogwork/settings.jsonc`. They run on this machine with your permissions, outside any agent sandbox. You are asked again whenever their text changes." One block for each command: its label and the command in a `pre` block. Buttons "Cancel" and "Approve and continue". | S | PF-14, GI-10 | `WorktreeLayoutApprovalDialogHost.tsx:27-85` | W |

### Danger

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-294 | "Remove project". Text: "Deletes the project entry and its threads. Files on disk are not touched." A button "Remove project" with a trash icon, in the destructive colour. | S | PJ-13 | `settings/ProjectSettingsPanel.tsx:704-742` | W |
| SP-295 | The confirmation: `Remove project "{name}" and delete its {n} threads?`, "Path: {folder}", buttons "Cancel" and "Remove project". | S | PJ-13 | `.repos/t3code/packages/client-runtime/src/state/projectRemoval.ts` | W |
| SP-296 | After the removal, the page shows "This project is no longer available." | C | PJ-13 | `settings/ProjectSettingsPanel.tsx:238-246` | S |
| SP-297 | Prototype option on that page: button "Prototype: put the project back". | C | — | Cogwork | W |
