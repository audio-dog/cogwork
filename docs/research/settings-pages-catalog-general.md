# Settings pages catalog: General

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- Short forms in the Source column. `SP` = t3code `apps/web/src/components/settings/SettingsPanels.tsx`. `P:` = a prototype file in `apps/desktop/src/renderer/src/components/`, without the prefix `settings-prototype-` (for example `P:row.tsx` is `settings-prototype-row.tsx`).
- Each setting of this page is for the machine only. The page has no Project selector, and a Project cannot override a row.
- The key in the Setting column is the key of the prototype. The build can change the key names.
- State W means: the control works, and the prototype keeps the value in its model of `settings.jsonc`. No setting of the prototype changes the app outside the Settings pages. The table "The build must also make" gives the real effect for each one.
- "Search words" are hidden words. The settings search finds the row by its title and by these words.
- The shared parts (page heading, section, row, reset, read-only state, problems, search jump, controls, "Advanced" fold, "Files" rows) are in the frame catalog: files `settings-pages-catalog-frame*.md`, IDs `SP-FR-`. The rows SP-GE-1 to SP-GE-13 are only pointers to them. Where a pointer and the frame catalog differ, the frame catalog is right.
- Settled on 2026-12-18: the words of set A (SP-D15) and problem display A (SP-D16). This file has no row for a rejected variant.

## General

The page heading is "General". Sections in sequence: "Notifications", "Sidebar", "Confirmations", "Display", "Background activity", "Files". The rows of a section show in the sequence of its table. No section has a description or an action in its heading.

### Pointers to the frame catalog (the parts that all four pages share)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-GE-1 | Page heading | "General" | Pointer. The full row is SP-FR-64. These four pages do not show the sentence "Applying settings for": SP-FR-69. | not a setting | SP-D8 | frame catalog | W |
| SP-GE-2 | Page column and scroll area | none | Pointer. The full row is SP-FR-16. | not a setting | SP-D8 | frame catalog | W |
| SP-GE-3 | Section and its box of rows | The section title | Pointer. The full rows are SP-FR-76 and SP-FR-77. | not a setting | ADR 0062 | frame catalog | W |
| SP-GE-4 | Row: title, description, status, control, layout | none | Pointer. The full rows are SP-FR-84 to SP-FR-93. | not a setting | ADR 0062 | frame catalog | W |
| SP-GE-5 | Reset button of a row | Tooltip: "Reset to default". Aria label: "Reset {row title} to default" | Pointer. The full rows are SP-FR-109, SP-FR-110, SP-FR-112 and SP-FR-113. The words are those of SP-D15. | not a setting | SP-D1, SP-D15 | frame catalog | W |
| SP-GE-6 | No source mark | none | Pointer. The full row is SP-FR-201. | not a setting | SP-D1 | frame catalog | W |
| SP-GE-7 | Read-only row: `settings.jsonc` does not parse | Tooltip: "settings.jsonc does not parse. Repair the file to change this setting." | Pointer. The full rows are SP-FR-116 and SP-FR-117. The other read-only reason (SP-FR-115, a Project is selected) cannot occur on these four pages: they always show the machine level (SP-FR-69). | not a setting | ADR 0062 | frame catalog | W |
| SP-GE-8 | Problem of the Settings file: banner on the page, and warning text at the row | Banner title: "1 problem" or "{n} problems". Row text: "{file path} {message}" | Pointer. The banner is SP-FR-144 and SP-FR-145 (with SP-FR-139 to SP-FR-143). The row text is SP-FR-146. The kinds of problem are SP-FR-131 to SP-FR-138. This is display A, the one that SP-D16 selected. | not a setting | SP-D16, ADR 0062 | frame catalog | W |
| SP-GE-9 | Search jump to a row or a section | none | Pointer. The full rows are SP-FR-58 to SP-FR-63. | not a setting | ADR 0062 | frame catalog | W |
| SP-GE-10 | Switch control | Aria label: the row title, or the aria label that the row gives | Pointer. The full rows are SP-FR-97 and SP-FR-96. A change writes at once: SP-FR-108. | not a setting | SP-D5 | frame catalog | W |
| SP-GE-11 | Select control | Aria label: the row title, or the aria label that the row gives | Pointer. The full rows are SP-FR-98 to SP-FR-100. A check mark shows the selected item (SP-FR-99). | not a setting | SP-D5 | frame catalog | W |
| SP-GE-12 | "Advanced" fold, the last line of a section | "Advanced" | Pointer. The full rows are SP-FR-120 to SP-FR-123, and SP-FR-62 for a search jump. General has no fold. | not a setting | ST-11 | frame catalog | W |
| SP-GE-13 | Button "Restore machine defaults", at the right of the page heading. On General only. | "Restore machine defaults" (reset icon before the text) | Pointer. The full rows are SP-FR-66 and SP-FR-204. The build needs are SP-FR-217 (a confirmation) and SP-FR-218 (the scope). | not a setting | SP-D15, ADR 0062 | frame catalog | W |

### Notifications

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-GE-14 | Section heading | "Notifications" | No description. No action. | not a setting | NO-01 | `SP:886` (`P:page-general-data.ts`) | W |
| SP-GE-15 | Row with a select | Title: "Thread notifications". Description: "System alerts when a thread finishes, fails, or needs input or approval. Applies to this device while Cogwork is open." Options: "Off", "Notifications only", "Sound only", "Notifications with sound" | Default "Off". Trigger width 14rem (full width on a narrow window). The fixture file starts with "Notifications only", so the select shows it and the reset button shows at the start. Search words: "notification sound alert completion input approval desktop". | `notifications.threads`: `off` \| `notifications` \| `sound` \| `notifications-and-sound`. Default `off`. machine | NO-01 | `settings/NotificationSettings.tsx:26` (`P:page-general-data.ts`) | W |
| SP-GE-16 | Row with a switch | Title: "In-app notifications". Description: "Show a toast when another thread finishes, fails, or needs input or approval while this app has focus." | Default off. Search words: "notification toast popup completion input approval failure". | `notifications.inApp`: boolean. Default `false`. machine | NO-04 | `SP:888` (`P:page-general-data.ts`) | W |

### Sidebar

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-GE-17 | Section heading | "Sidebar" | No description. No action. | not a setting | PJ-16 | `SP:906` | W |
| SP-GE-18 | Row with a select | Title: "Project order". Description: "Order of projects in the sidebar project picker and command palette." Options: "Last user message", "Created at", "Manual" | Default "Last user message". Trigger width 11rem. Search words: "sort projects sidebar manual created recent". | `sidebar.projectOrder`: `updated_at` \| `created_at` \| `manual`. Default `updated_at`. machine | PJ-16 | `SP:943` (`P:page-general-data.ts`) | W |
| SP-GE-19 | Row with a switch | Title: "Working section". Description: "Fold working and monitoring threads into a Working section. They return to the top of the inbox when they need you." | Default on. Search words: "hide fold running monitoring threads inbox sidebar shelf". | `sidebar.workingSection`: boolean. Default `true`. machine | TH-13 | `SP:983` (`P:page-general-data.ts`) | W |

### Confirmations

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-GE-20 | Section heading | "Confirmations" | No description. No action. | not a setting | TH-44 | `SP:1016` | W |
| SP-GE-21 | Row with a switch | Title: "Unpin confirmation". Description: "Ask before unpinning a thread from the pinned section." Aria label of the switch: "Confirm thread unpinning" | Default off. Search words: "ask before thread pinned section". | `confirmations.threadUnpin`: boolean. Default `false`. machine | TH-44 | `SP:1017` | W |
| SP-GE-22 | Row with a switch | Title: "Archive confirmation". Description: "Require a second click on the inline archive action before a thread is archived." Aria label: "Confirm thread archiving" | Default off. Search words: "ask before thread second click inline action". | `confirmations.threadArchive`: boolean. Default `false`. machine | TH-44 | `SP:1042` | W |
| SP-GE-23 | Row with a switch | Title: "Delete confirmation". Description: "Ask before deleting a thread and its chat history." Aria label: "Confirm thread deletion" | Default on. Search words: "ask before thread chat history". | `confirmations.threadDelete`: boolean. Default `true`. machine | TH-44 | `SP:1069` | W |
| SP-GE-24 | Row with a switch | Title: "Terminal close confirmation". Description: "Ask before closing terminals and stopping their running processes." Aria label: "Confirm terminal closing" | Default on. Search words: "ask before delete stop process shell console history". | `confirmations.terminalClose`: boolean. Default `true`. machine | TE-09 | `SP:1094` | W |

### Display

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-GE-25 | Section heading | "Display" | No description. No action. | not a setting | US-09 | `SP:1164` | W |
| SP-GE-26 | Row with a switch | Title: "Show usage consumed". Description: "Fill usage limit bars from 0% to 100% used instead of draining the remaining allowance." | Default off. Search words: "usage limits bars direction used remaining quota percent". | `display.usageLimitsShowUsed`: boolean. Default `false`. machine | US-09 | `SP:1165` | W |
| SP-GE-27 | Row with a select | Title: "Time format". Description: "System default follows your browser or OS clock preference." Options: "System default", "12-hour", "24-hour". Aria label of the select: "Timestamp format" | Default "System default". Trigger width 10rem. Search words: "timestamp clock locale system browser os 12 hour 24 hour". The fixture can put the bad value `military` in the file: the page then shows the banner "1 problem" with the line "`display.timestampFormat` Value not valid. …" and the link "Show the setting" (SP-FR-144, SP-FR-141, SP-FR-142), the row shows the warning text (SP-FR-146), the select shows "System default", and the reset button shows (SP-FR-138). This is the start state of the fixture. | `display.timestampFormat`: `locale` \| `12-hour` \| `24-hour`. Default `locale`. machine | TL-12 | `SP:1239` | W |

### Background activity

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-GE-28 | Section heading | "Background activity" | No description. No action. The section has one row. | not a setting | AU-16 | Cogwork. t3code has the row on its Maintenance page. | W |
| SP-GE-29 | Row with a switch | Title: "Keep awake while agents work". Description: "Stop the computer from going to sleep while agents are working, and let it sleep once they finish. Closing a laptop lid still puts it to sleep." | Default on. The switch changes only the value. Search words: "caffeinate sleep prevent stay awake power laptop lid inhibit". | `background.keepAwakeWhileAgentsWork`: boolean. Default `true`. machine | AU-16 | `SP:2470` (`P:page-general-data.ts`) | S: the build must hold the computer awake while a Run works, and release it when no Run works. |

### Files

"Files" is the last section. It is new: SP-D4 moved "Open settings file" from the header to a row.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-GE-30 | Section heading | "Files" | No description. No action. The section has one row on General. Frame row: SP-FR-124. | not a setting | SP-D4 | Cogwork (`P:page-general-data.ts`, `P:page-general.tsx`) | W |
| SP-GE-31 | Row "Settings file" | Title: "Settings file". Description: the path of the file in a monospace font: "settings.jsonc" | Frame row: SP-FR-126. The row is not a setting: it has no reset button and no problem text. The row id is `settings-file-machine`. The row stays active when the file does not parse, so a person can open the file to repair it. The settings search finds it by "Settings file" and by the search words "settings.jsonc json open edit file". | not a setting: the Settings file of the machine | SP-D4 | Cogwork (`P:row.tsx` `SettingsFileRow`) | W |
| SP-GE-32 | Button "Open" of the row | "Open". Aria label: "Open settings.jsonc" | Outline button, size `sm`. Frame row: SP-FR-129. A click shows only the notice SP-GE-34. | not a setting | SP-D4 | Cogwork (`P:row.tsx`) | S: the build must open the real file in the editor of the person. |
| SP-GE-33 | Status line of the row, when the file does not exist | "This file does not exist." | Frame row: SP-FR-130. The status line shows below the path, and the button "Open" is disabled. The fixture always has the machine file, so no person saw this state on General. For the product, SP-FR-213 says that Cogwork makes the file and then opens it. | not a setting | SP-D4 | Cogwork (`P:row.tsx`, `P:words.ts`) | S |
| SP-GE-34 | Notice, at the right of the page heading | "Opened settings.jsonc" | Frame row: SP-FR-65. One line of muted 12px text. It fades in (200 ms) and goes after 4 seconds. It is an `output` element, so a screen reader reads it. A second click starts the 4 seconds again. A long text is cut with an ellipsis. | not a setting | SP-D4 | Cogwork (`P:layout.tsx` `Notice`) | S: a fake effect. See SP-GE-32. |

The tables "The build must also make", "Different from t3code, on purpose", "Left out", "Accepted with the prototype" and "Still open" for this page are in `settings-pages-catalog-general-notes.md` (SP-GE-35 to SP-GE-54, and the audit rows SP-GE-55 to SP-GE-60).
