# Settings pages catalog: the frame, reset, read-only state, fold and file rows

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file continues `settings-pages-catalog-frame.md`, which explains the terms and the columns. `S/` is `.repos/t3code/apps/web/src/components/settings/`. A name in parentheses is a prototype file without the prefix `settings-prototype-`. The words are those of set A, which the maintainer picked (SP-D15): the rejected sets are in `settings-pages-catalog-frame-words.md`.

## The reset

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-FR-109 | Reset button (ghost icon button, 20 × 20 px, a back arrow of 12 px, muted) | Aria label: "Reset &lt;title&gt; to default", for example "Reset Branch prefix to default". The aria label is the same for the machine and for a Project | Directly after the title of the row. A click removes the key from the writable file of the level. The row then shows the value of the next source. No confirmation. | removes the key of the row | SET-10 | `S/settingsLayout.tsx` (`SettingResetButton`) (layout, row) | W |
| SP-FR-110 | Reset, machine form | Tooltip (above): "Reset to default" | At the machine level. It shows when the key is in the machine Settings file: also when the value is equal to the default, and also when the value is not valid. | removes the key from the machine file | SET-10, SP-D15 | `S/settingsLayout.tsx` (row: `SettingReset`) | W |
| SP-FR-111 | Reset, Project form | Tooltip (above): "Reset to inherited value" | For a Project. It shows when the key is in the Settings file of the Project in the Data folder: when a person set a value for this Project in the app. It is the only sign on a row that the Project has its own value (SP-D1). A value from the Project file gives no reset: Cogwork does not write that file. | removes the key from the Settings file of the Project | SET-10, PJ-10, SP-D1, SP-D15 | `S/settingsLayout.tsx` (row) | W |
| SP-FR-112 | Reset: hidden states | none | The row has no reset when the key is not in the writable file, and when the row is read-only (SP-FR-115, SP-FR-116). | not a setting | SET-10, SET-19 | `S/settingsLayout.tsx` (row: `canReset`) | W |
| SP-FR-113 | Reset: the focus | none | After a click the row gets the focus, because the button goes away. The page does not scroll. | not a setting | ST-01 | `S/settingsLayout.tsx` (layout) | W |
| SP-FR-114 | Reset of a row with more than one key | (given by the page) | A page can put the same button on a row of its own, with its own rule and aria label: for example a font row removes the key of the font and the key of the size. The catalog of each page has these rows. | (the keys of the row) | SET-10 | `S/TypographySettings.tsx` (layout: `SettingResetButton`) | W |

## The read-only state

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-FR-115 | Read-only: a setting that a Project cannot override | Tooltip (above): "Saved on this machine. Select All projects to change it." | For a selected Project, on a page with the picker, a row whose definition has `projectCanOverride: false` stays in the page. It shows the machine value. Its control is at 50 % strength and does not react (`inert`). It has no reset. | not a setting | SET-19, SP-D15 | `S/settingsLayout.tsx` (`inertControl`) (row: `readOnlyReasons`; layout: `SettingsInertControl`) | W |
| SP-FR-116 | Read-only: the writable file does not parse | Tooltip (above): "&lt;path&gt; does not parse. Repair the file to change this setting.", with the path "settings.jsonc" or "projects/&lt;ProjectId&gt;/settings.jsonc" | Each control of the level is in the read-only form while the writable file of that level does not parse. The reason of SP-FR-115 has priority when the two apply. A machine file that does not parse does not make the rows of a Project read-only, and a Project file that does not parse makes no row read-only. | not a setting | SET-24 | Cogwork (row: `readOnlyReasons`) | W |
| SP-FR-117 | Read-only: the form of the control | none | A wrapper around the control is in the tab order and shows a focus ring, so the tooltip opens with the pointer and with the keyboard. The control inside takes no pointer and no key. On a narrow row the wrapper is as wide as the row. | not a setting | SET-19 | `S/settingsLayout.tsx` (layout: `SettingsInertControl`) | W |
| SP-FR-118 | Read-only: the content below a row | none | The `children` of a read-only definition row (SP-FR-90) are at 50 % strength and do not react. They have no tooltip. | not a setting | SET-19 | Cogwork (row: `SettingRow`) | W |
| SP-FR-119 | Read-only reason for a row of a page | (the same words) | A page gets the reason for a key (`useSettingReadOnlyReason`) and uses the same wrapper on a row of its own. Harnesses, Projects and Threads do this. | not a setting | SET-19 | Cogwork (row) | W |

## The "Advanced" fold

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-FR-120 | Fold trigger (the last line of a section box) | "Advanced" | A line at least 40 px high, as wide as the box: a right arrow of 14 px, then the word in small muted text of medium weight. On hover the text gets the usual text colour. It shows a focus ring inside its edge. Enter or Space opens and closes it. The pages that use it: Appearance (two sections), Chat, Threads, Source control & issues, Worktrees (two sections). | not a setting: not kept | ST-01 | `S/AdvancedSettings.tsx` (layout: `AdvancedSettings`) | W |
| SP-FR-121 | Fold: closed | none | The state at the start of each page. The rows inside do not show. The trigger has the round bottom corners of the box. | not a setting | ST-01 | `S/AdvancedSettings.tsx` (layout) | W |
| SP-FR-122 | Fold: open | none | The arrow turns 90° in 150 ms (at once when the system asks for less motion). The rows show below a line, with a line between them. The fold goes back to closed when the page or the level changes (SP-FR-17). | not a setting | ST-01 | `S/AdvancedSettings.tsx` (layout) | W |
| SP-FR-123 | Fold: the rows it can open for | none | The page gives the fold the ids of the rows inside (`targetIds`). A jump to one of them opens the fold. | not a setting | SET-09 | `S/AdvancedSettings.tsx` (layout) | W |

## The "Files" rows

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-FR-124 | Section "Files" on General (the last section) | "Files" | It has one row: the machine Settings file. | not a setting | ST-32, SET-15, SP-D4 | Cogwork (page-general, page-general-data) | W |
| SP-FR-125 | Section "Files" on Projects (for a selected Project) | "Files" | It has two rows: the Project file, then the Settings file of the Project in the Data folder. The Projects catalog has the place of the section. | not a setting | ST-32, PF-16, SP-D4 | Cogwork (page-projects) | W |
| SP-FR-126 | File row: machine Settings file | Title: "Settings file". Description, in the code font: "settings.jsonc" | Row id `settings-file-machine`. The search finds it as "Settings file" (hidden words: "settings.jsonc json open edit file"). | not a setting: a file | ST-32, SET-15 | Cogwork (row: `SettingsFileRow`) | W |
| SP-FR-127 | File row: Project file | Title: "Project file". Description: ".cogwork/settings.jsonc" | Row id `settings-file-projectFile`. | not a setting: a file | ST-32, PF-16 | Cogwork (row) | W |
| SP-FR-128 | File row: Settings file of the Project | Title: "Project settings". Description: "projects/&lt;ProjectId&gt;/settings.jsonc", for example "projects/prj_docs/settings.jsonc" | Row id `settings-file-project`. | not a setting: a file | ST-32, SET-15, SP-D15 | Cogwork (row) | W |
| SP-FR-129 | File row: button "Open" (outline, small) | "Open". Aria label: "Open &lt;path&gt;" | A click shows the notice "Opened &lt;path&gt;" (SP-FR-65). It opens no file. | not a setting | ST-32, SET-15 | `S/KeybindingsSettings.tsx` ("Open keybindings.json") (row) | S: the build must open the file in the editor of the person. |
| SP-FR-130 | File row: the file does not exist | Status: "This file does not exist." | For a Project with no Project file (the Project "docs-site"), the row shows the status and the button is disabled. | not a setting | PF-16 | Cogwork (row) | W |
