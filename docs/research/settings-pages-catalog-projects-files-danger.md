# Settings pages catalog: Projects, the sections "Files" and "Danger"

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` explains the columns. The two sections show only when a Project is selected. They are the last two sections of the page.

`S/` = `.repos/t3code/apps/web/src/components/settings/`. Prototype files: `projects` = `settings-prototype-page-projects.tsx`, `row` = `settings-prototype-row.tsx`, `words` = `settings-prototype-words.ts`, `layout` = `settings-prototype-layout.tsx`.

## Projects

### Files

The section is the place of "Open settings file" for a Project (SP-D4). A Project has two files of settings. The **Project file** is in the Project folder, and the people who commit to the Project write it. The **Project settings** are the file that the app writes when a person changes a setting with this Project selected. It is in the Data folder of Cogwork, not in the Project folder. The General page has the same kind of row for the Settings file of the machine. The frame has the shared rows: the section SP-FR-125, the two file rows SP-FR-127 and SP-FR-128, the button SP-FR-129, the state with no file SP-FR-130, and the words SP-FR-170, SP-FR-171 and SP-FR-173 to SP-FR-175.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-182 | Section heading | "Files" | Two rows. | not a setting | SP-D4 | Cogwork (projects) | W |
| SP-PR-183 | Row "Project file" | Title: "Project file". Description: ".cogwork/settings.jsonc" in a code font. | The path is from the Project folder. A search target (search words: settings.jsonc, json, open, edit, file). | not a setting: a file | SP-D4, PF-16 | Cogwork (row, words) | W |
| SP-PR-184 | Status line of "Project file" when the Project has no such file | "This file does not exist." | Very small, muted, below the path. The button "Open" is then disabled. To see it: select docs-site. | not a setting | SP-D4 | Cogwork (row) | W |
| SP-PR-185 | Button "Open" of "Project file" | "Open". Aria label: "Open .cogwork/settings.jsonc". | A small outline button. Disabled when the file does not exist. In the prototype a click shows the notice SP-PR-186 and opens nothing. | not a setting | SP-D4, ADR 0062 | Cogwork (row) | S: the build opens the file in the editor of the person ("The app has a command that opens a file", ADR 0062). |
| SP-PR-186 | Notice after "Open" | "Opened .cogwork/settings.jsonc" or "Opened projects/{ProjectId}/settings.jsonc" | A very small muted text beside the heading of the page. It fades in (200ms) and goes after 4 seconds. A second "Open" starts the 4 seconds again. It truncates. It is an `output` element, so a screen reader says it. | not a setting | SP-D4 | Cogwork (layout) | W; the build decides if the notice stays when the file really opens. |
| SP-PR-187 | Row "Project settings" | Title: "Project settings". Description: "projects/{ProjectId}/settings.jsonc" in a code font, for example "projects/prj_cogwork/settings.jsonc". | The path is from the Data folder. A search target. In the prototype this file always exists, so the status line SP-PR-184 never shows on this row. | not a setting: a file | SP-D4, ADR 0062 | Cogwork (row, words) | W |
| SP-PR-188 | Button "Open" of "Project settings" | "Open". Aria label: "Open projects/{ProjectId}/settings.jsonc". | As SP-PR-185. | not a setting | SP-D4 | Cogwork (row) | S: as SP-PR-185. |
| SP-PR-189 | The rows when a file does not parse | none | The two rows do not change: "Open" stays enabled, so that the person can repair the file. The parse error shows in the banner of problems (SP-FR-144, SP-FR-140, SP-D16) and in SP-PR-86. | not a setting | ADR 0062 | Cogwork | W |

### Danger

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-190 | Section heading | "Danger" | One row. | not a setting | PJ-13 | `S/ProjectSettingsPanel.tsx:704-742` (projects) | W |
| SP-PR-191 | Row "Remove project" | Title: "Remove project". Description: "Deletes the project entry and its threads. Files on disk are not touched." | A search target (search words: delete, remove, project, threads). | not a setting: an action | PJ-13 | same | W |
| SP-PR-192 | Button "Remove project" | "Remove project", with a trash icon | A small outline button with a border and text in the destructive colour, and a light destructive background on hover. It opens the confirmation. It removes nothing by itself. | not a setting | PJ-13 | same | W |
| SP-PR-193 | The confirmation | none | An alert dialog of the app. It always shows: no setting turns it off. | not a setting | PJ-13, PM-12 | `.repos/t3code/packages/client-runtime/src/state/projectRemoval.ts` (projects) | W |
| SP-PR-194 | Title of the confirmation | "Remove project "{name}" and delete its {n} threads?" With one thread: "…its 1 thread?" | The name is the name of the Project as the row "Name" shows it. The number is the count of all threads of the Project. Fixtures: cogwork 42, docs-site 1, billing-api 7. | not a setting | PJ-13 | same | W |
| SP-PR-195 | Description of the confirmation | "Path: {Project folder}", for example "Path: ~/sites/cogwork" | — | not a setting | PJ-13 | same | W |
| SP-PR-196 | Button "Cancel" | "Cancel" | It closes the confirmation and removes nothing. Escape does the same. | not a setting | PJ-13 | same | W |
| SP-PR-197 | Button "Remove project" of the confirmation | "Remove project" | Destructive. It removes the Project and closes the confirmation. | not a setting | PJ-13 | same | W; S for the effect: the prototype only sets a mark. |
| SP-PR-198 | The page after the removal | "This project is no longer available." | See SP-PR-26. In the prototype the Project stays selected and stays in the Project picker and on the Archive page. | not a setting | PJ-13 | `S/ProjectSettingsPanel.tsx:238-246` (projects) | S: the build deletes the Project entry and its threads, leaves the files on the disk, and decides what the page selects next. |
