# Settings pages catalog: Projects

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The Projects page is in ten files:

- this file: the two states of the page, the import row, the rows of the Project record, and "New threads";
- `settings-pages-catalog-projects-icon-dialogs.md`: the two dialogs of "Project icon";
- `settings-pages-catalog-projects-actions.md`: the Actions list, the import menu, the rows about the Project file;
- `settings-pages-catalog-projects-action-editor.md`: the action editor and its delete confirmation;
- `settings-pages-catalog-projects-repositories.md`: Repositories, the ignore switch, the "Add folder" dialog;
- `settings-pages-catalog-projects-worktree-layout.md`: Worktree layout, the approval prompt, and the rejected form "Switch";
- `settings-pages-catalog-projects-files-danger.md`: Files, Danger and its confirmation;
- `settings-pages-catalog-projects-build-notes.md`: what the build must also make;
- `settings-pages-catalog-projects-notes.md`: the differences from t3code, the rows left out, the accepted answers and the open questions;
- `settings-pages-catalog-projects-audit-additions.md`: the rows of the audit (SP-PR-250 and after): more item rows, more rows for the build, and the check against the decisions PF-01 to PF-19 and PM-01 to PM-39.

How to read the tables:

- **Project file** = the file `.cogwork/settings.jsonc` in the Project folder. People who commit to the Project write it. It is the `t3.json` of t3code.
- **Project record** = the data that Cogwork keeps for one Project: its name, icon, pin, archive mark, actions and folders. A field of the record is not a setting (ADR 0062, "What is not a setting").
- **Source.** `S/` = `.repos/t3code/apps/web/src/components/settings/`. The prototype file is in parentheses: `projects`, `projects-data`, `projects-state`, `projects-icon` and the others are `settings-prototype-page-<name>` in `apps/desktop/src/renderer/src/components/`. `row` and `layout` are `settings-prototype-<name>.tsx`.
- **State.** W = works in the prototype (in memory). S = shown only.
- **The shared parts** are in `settings-pages-catalog-frame*.md`: section SP-FR-76 to SP-FR-82; row and its layout SP-FR-84 to SP-FR-93; select SP-FR-98 to SP-FR-101; reset button SP-FR-109 to SP-FR-114; read-only states SP-FR-115 to SP-FR-119; "Files" rows SP-FR-125 to SP-FR-130; problems SP-FR-131 to SP-FR-147 (the banner SP-FR-144, the text at a row SP-FR-146); tooltip timing SP-FR-15. The model picker and the effort control are SP-MP-… in `settings-pages-catalog-model-picker*.md`.
- **Prototype controls.** Four controls have the words "Prototype option" or "Prototype: …" (SP-PR-27, SP-PR-135, SP-PR-153, SP-PR-154). They are not part of the product. The build does not make them.
- Fixtures of the prototype: the Projects "cogwork" (`~/sites/cogwork`, has a Project file), "docs-site" (`~/sites/docs-site`, no Project file) and "billing-api" (`~/work/billing-api`, a Project file with problems).

## Projects

The page is in the group "Code" of the settings sidebar (SP-FR-29). The heading is "Projects" (SP-FR-64). Below it is the sentence "Applying settings for" (SP-FR-67, SP-D15) with the Project picker (SP-FR-70 to SP-FR-75). The banner of problems (SP-FR-144, SP-D16) shows below the header when the selected level has a problem. The page has two states: "All projects", and one Project. The gap between the blocks of this page is 6 (the other pages: 8).

### The page in its two states

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-1 | State "All projects" | none | The page shows, in this order: the import row (SP-PR-3), the section "Actions" for the list of the machine (SP-PR-60 and the rows after it), the text SP-PR-5. No other section shows. | not a setting | PJ-08 | `S/ProjectsSettings.tsx:66-75` (projects) | W |
| SP-PR-2 | State "one Project" | none | The page shows, in this order: the import row, the alert SP-PR-6, the rows of the Project record with no visible title (Name, Project icon, Pin, Archive), then the sections "New threads", "Actions", "Repositories", "Worktree layout" (only when the Project file declares a command), "Files", "Danger". | not a setting | PJ-05 to PJ-14 | `S/ProjectSettingsPanel.tsx:265-769` (projects) | W |
| SP-PR-3 | Import row, the first block of the page in the two states | Title: "Import projects and their threads" | One row in its own bordered group, with no section title and no description. | not a setting: an action | PJ-12 | `S/ProjectsSettings.tsx:45-57` (projects) | S |
| SP-PR-4 | Button "Open" of the import row | "Open" | A small outline button. A click does nothing in the prototype. In t3code it opens the page `/welcome` at the import part. | not a setting | PJ-12 | `S/ProjectsSettings.tsx:45-57` (projects) | S: the build decides what opens (see "Still open"). |
| SP-PR-5 | Text below "Actions", state "All projects" | "Choose a project to manage its name, icon, repositories and actions." | Small, muted, with the side padding of a row. The last item of the page in this state. | not a setting | — | `S/ProjectsSettings.tsx:70-75` (projects) | W |
| SP-PR-6 | Alert, state "one Project", after the import row | "Can't find a setting? Keep this project picked above and hop to any other settings page." | An alert of the default (neutral) kind with an information icon. It cannot be closed. | not a setting | — | `S/ProjectSettingsPanel.tsx:546-555` (projects) | W |
| SP-PR-7 | Search targets of the page | "Import projects and their threads", "Name", "Project icon", "Pin", "Archive", "Actions", "Create command", "Remove command", "Project file", "Project settings", "Remove project", and the rows of "New threads" | A result of the settings search opens the page and scrolls to the row. A search for a Repository ("ignore", "repository") jumps to the section "Repositories". Most targets exist only when a Project is selected. | not a setting | ADR 0062 | `S/settingsSearch.ts` (projects-data) | W |

### Project (the section title is hidden)

The section has the title "Project" for a screen reader only.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-8 | Row "Name" | Title: "Name". Description: "The shared name for this project group in the sidebar and thread lists." | No reset button. | not a setting: the name in the Project record | PJ-14, PM-11 | `S/ProjectSettingsPanel.tsx:564-603` (projects) | W |
| SP-PR-9 | Text input of "Name" | Aria label: "Project name" | Height 7, width 64 (full width when the window is narrow). It shows the name. It saves when the focus leaves it. Enter takes the focus away, so Enter saves too. The spaces at the two ends are removed. An empty text is not saved, and no message shows. The new name shows in the confirmation of "Remove project". In the prototype the Project picker and the Archive page keep the first name. | as SP-PR-8 | PJ-14 | same (projects) | W |
| SP-PR-10 | Row "Project icon" | Title: "Project icon" | The description shows the current icon (SP-PR-11, SP-PR-12). At the right: the preview, then two buttons. | not a setting: the icon in the Project record | PJ-07, PF-19 | `S/ProjectSettingsPanel.tsx:604-649` (projects) | W |
| SP-PR-11 | Description of "Project icon" | "Automatic". For an icon: "{icon name} · {colour}", for example "rocket · blue". For a monogram: "{letters} · {colour}". For an emoji: the emoji. For a file: the path of the file. | It changes when a dialog saves. | as SP-PR-10 | PJ-07 | same (projects-icon) | W |
| SP-PR-12 | Description when the icon comes from the Project file | "{path} · .cogwork/settings.jsonc", for example "apps/desktop/resources/icon.png · .cogwork/settings.jsonc" | It shows when the person chose no icon ("Automatic") and the Project file gives an icon path. The preview then shows the file icon. An icon that the person chooses in the app wins over the file. Fixture: cogwork. | not a setting: the icon path of the Project file | PF-19 | Cogwork (projects) | W |
| SP-PR-13 | Preview of the icon, before the buttons | none | A square of size 6. "Automatic": the first two letters or digits of the name, in capitals, very small and semibold, on a muted rounded square. An icon: the icon in its colour. A monogram: white letters on a square of its colour. An emoji: the emoji. A file: a general image icon (the prototype does not load the image). | as SP-PR-10 | PJ-07 | `S/ProjectFaviconThumbnail.tsx` (projects-icon) | W; S for a file: the build shows the image. |
| SP-PR-14 | Reset button of "Project icon" | Tooltip: "Reset to default". Aria label: "Reset project icon to default". | The button of SP-FR-109, with the tooltip of the machine form also when a Project is selected. It shows when the person chose an icon (the value is not "Automatic"). A click gives "Automatic". | as SP-PR-10 | PJ-07 | same (projects) | W |
| SP-PR-15 | Button "Choose icon" | "Choose icon". Aria label: "Choose a project icon". | A small outline button. It opens the dialog "Choose project icon" (SP-PR-28). | as SP-PR-10 | PJ-07 | same (projects) | W |
| SP-PR-16 | Button "Choose file" | "Choose file". Aria label: "Choose a project icon file". | A small outline button. It opens the file dialog (SP-PR-48). | as SP-PR-10 | PJ-07 | same (projects) | W |
| SP-PR-17 | Row "Pin" | Title: "Pin". Description: "Pinned projects come first in project pickers." | No reset button. | not a setting: the pin in the Project record | PJ-06 | `S/ProjectSettingsPanel.tsx:652-668` (projects) | W |
| SP-PR-18 | Switch of "Pin" | Aria label: "Pin project" | Off for a new Project. No picker of the prototype changes its order. | as SP-PR-17 | PJ-06 | same | W; S for the order in the pickers. |
| SP-PR-19 | Row "Archive" | Title: "Archive". Description, not archived: "Hides the project from project pickers. Threads and files are kept." Archived: "Hidden from project pickers. Threads and files are kept." | The description and the button change at once. | not a setting: the archive mark in the Project record | PJ-06 | `S/ProjectSettingsPanel.tsx:669-695` (projects) | W |
| SP-PR-20 | Button of "Archive" | "Archive" or "Unarchive" | A small outline button. No confirmation. In the prototype the Project stays in the Project picker and stays selected. | as SP-PR-19 | PJ-06 | same | W; S for the pickers. |

### New threads

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-21 | Section heading | "New threads" | Two rows. "Permissions" and "Fallback model" are not here: they are on the Threads page. | not a setting | PJ-10 | `S/ProjectSettingsPanel.tsx:699` (projects) | W |
| SP-PR-22 | Row "Model" | Title: "Model". Description: "Model for new threads in this project." | The same key as "Model" on the Threads page with this Project selected (SP-TH-13): a change in one place shows in the other. The reset button (SP-FR-109, SP-FR-111) has the tooltip "Reset to inherited value" (SP-D15). The status line "OpenCode is turned off." shows as in SP-TH-15. Read-only state: SP-PR-250. | `threads.defaultModel`, default `automatic`, `machine+Project`. The Project file cannot hold it (PF-04: it selects a model); the prototype accepts it there (SP-PR-268). | MO-01, PJ-10 | `S/ProjectDefaultsSettings.tsx:139-221`, `:356-361` (projects) | W |
| SP-PR-23 | Model picker and effort control of SP-PR-22 | Aria labels: "Model: {name}", "Model effort: {level}" | SP-MP-1 to SP-MP-30. | as SP-PR-22, and `threads.defaultModelEffort` | MO-01, MO-07, SP-D6 | same (model-picker) | W |
| SP-PR-24 | Row "Workspace" | Title: "Workspace". Description: "Where new threads in this project start." | The same key as SP-TH-23. The reset button (SP-FR-109, SP-FR-111) shows when the Settings file of the Project holds the key. With no value of the Project, the value of the Project file applies, then the machine value (SP-FR-199). Read-only state: SP-PR-250. | `threads.workspace`, default `local`, `machine+Project+Project file` | GI-01, PJ-10, PF-05 | `S/ProjectDefaultsSettings.tsx:222-268` (projects) | W |
| SP-PR-25 | Select of "Workspace" | Aria label: "Default workspace". Options: "Current checkout", "New worktree". | As SP-TH-24 (the select of SP-FR-98 to SP-FR-100). | as SP-PR-24 | GI-01 | same (row) | W |

### After "Remove project"

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-26 | The page of a Project that was removed | "This project is no longer available." | Small, muted, centred. It replaces all blocks of the page, also the import row. The heading and the Project picker stay. In the prototype the Project stays selected and stays in the picker. | not a setting | PJ-13 | `S/ProjectSettingsPanel.tsx:238-246` (projects) | W |
| SP-PR-27 | Prototype control on that page | "Prototype: put the project back" | A very small outline button below the text. It restores the Project. Not part of the product. | not a setting | — | Cogwork (projects) | W |
