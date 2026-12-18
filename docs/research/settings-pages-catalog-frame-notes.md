# Settings pages catalog: the frame, notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file continues `settings-pages-catalog-frame.md`. `S/` is `.repos/t3code/apps/web/src/components/settings/`. "ADR 0062" is `docs/adr/0062-*.md` on `main`. "#1738" is the resolution of the settings files prototype (2026-12-17), which has the dated notes for ADR 0062.

The audit of 2026-12-18 added more rows to each table of this file: they are in `settings-pages-catalog-frame-audit-additions.md` (SP-FR-259 to SP-FR-275).

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-FR-206 | The three Settings files on disk, read and written through the daemon. A write changes one key and keeps the other text and the comments of the file. A reset removes the key and the comments on that key (#1738). | The prototype holds the three files in memory. | ADR 0062, "A file for each Scope" |
| SP-FR-207 | The daemon watches the files. A change by hand shows in the open Settings page with no restart: the values, the resets, the problems. More cases of a change are in SP-FR-263 and SP-FR-264. | The prototype has no file. | ADR 0062; #1738 (the watch) |
| SP-FR-208 | The rule for a control with a draft (a text field, a number field) when the file changes below it. | No file changes in the prototype. | Cogwork |
| SP-FR-209 | The copy of the last good values of a file that does not parse, kept in `cache/settings/` (#1738), so a restart gives the same values. Without the copy the defaults apply. | The prototype keeps the entries in memory and only adds a parse error. | ADR 0062, "A value or a file that is not valid" |
| SP-FR-210 | A JSON Schema made from the Setting definitions, so an editor completes a key and marks a bad value. | Not a part of the UI. | ADR 0062 |
| SP-FR-211 | The real "Open": the file opens in the editor of the person. For a problem with a line, at that line. | The prototype shows "Opened &lt;path&gt;" for 4 seconds. | ADR 0062 (a command that opens a file); `S/KeybindingsSettings.tsx` |
| SP-FR-212 | The failure of "Open": no editor, or the open command fails. A text or a toast says so. | The stand-in cannot fail. | `S/KeybindingsSettings.tsx` (it uses `toastManager`) |
| SP-FR-213 | "Open" for a machine Settings file or a Settings file of a Project that does not exist yet: Cogwork makes the file, then opens it. | In the prototype these two files always exist. Only a Project file can be absent. | Cogwork |
| SP-FR-214 | The failure of a write: the disk refuses, or the file stopped parsing since the last read. The row goes back to the value of the file and shows the error. | A write in the prototype cannot fail. | Cogwork |
| SP-FR-215 | A toast component in `@cogwork/ui`, or a decision that Settings uses inline text only. | `@cogwork/ui` has no toast. The prototype has the notice line in the header. | first-pass SP-90 |
| SP-FR-216 | The loading state: what a page shows before the daemon gave the values the first time. | The values are in memory from the start. | `S/SettingsSidebarNav.tsx` (`Suspense`) |
| SP-FR-217 | A confirmation before "Restore machine defaults": "Restore default settings?" with the list of the settings that change ("This will reset: …"), in the destructive form. | The prototype removes the keys with one click. | `S/SettingsPanels.tsx:675` (`restoreDefaults`) |
| SP-FR-218 | The scope of "Restore machine defaults". In t3code it resets each machine setting of the app that is not the default, from each page. In the prototype it removes only the keys of General. The build must state which. | The prototype has the small form. | `S/SettingsPanels.tsx` (`useSettingsRestore`) |
| SP-FR-219 | A test that fails when a Setting definition has no place on a page and no mark "file only". | The prototype shows the list in the notes of the prototype bar. | ADR 0062, "Search, reset, and the mark for the source" |
| SP-FR-220 | Two more fields of a Setting definition: the mark "no row on a Settings page", and the mark "the `settings` Tool cannot change it". | The prototype table has no such field. | ADR 0062, "One table of Setting definitions" |
| SP-FR-221 | A schema for the value of each definition (a list setting: SP-FR-268). The prototype has only four control kinds (a boolean, one of a list, a whole number or `null`, a text). The pages hold lists and objects in local state (snooze presets, the layout of a sidebar row, the items of the thread details, the themes). | The four kinds were sufficient for the frame. | ADR 0062; `settings-pages-catalog-definitions-2.md` |
| SP-FR-222 | Hidden search words for each definition. 75 of the 92 definitions have them. | Not complete. | `S/settingsSearch.ts` |
| SP-FR-223 | A jump to a target that the page does not show for the selected level (for example a row of one Project while the machine is selected). In the prototype nothing moves, and the `jump` param stays until a target with that id shows later. The build must remove the jump, or select what the target needs. | The prototype removes the jump only when the target shows. | `S/settingsLayout.tsx`, `S/SettingsScopeNotice.tsx` |
| SP-FR-224 | A second scroll after an "Advanced" fold opened, so the row is in the middle when the fold has its full height. | Polish. | `S/AdvancedSettings.tsx` |
| SP-FR-225 | The text control: Enter writes the text. A limit on the length, and a rule for each text that has one. | The prototype writes on blur only and checks nothing. | Cogwork; `S/BranchNamingSettings.tsx` |
| SP-FR-226 | The number control: a visible error or a correction that the person sees, for a number outside the range or an empty field. The prototype clamps with no sign, and an empty field becomes the minimum. | Plain number field. | `S/StorageSettings.tsx` (`RetentionControl` holds a draft) |
| SP-FR-227 | The unit of a number control in the singular for each unit. The prototype has the fixed word "day". | Only "days" exists. | Cogwork |
| SP-FR-228 | The place that "Back to app" and Escape go to: the thread and the view that were open before Settings. | The prototype always goes to the chat home (`/layout-prototype`). | SP-D8 |
| SP-FR-229 | The other ways to open Settings: an App command with a keybinding, an item of the application menu, and a link from the app to one page or one row (the `page` and `jump` of the route). | The prototype has only the gear icon. | ADR 0062, "App commands and keybindings" |
| SP-FR-230 | The shared sidebar width without the space of the right panel. The width hook keeps space for the right panel of the chat when its store says "open". Settings has no right panel, so the limit must not use it. | The prototype uses the chat hook with no change. | `sidebar-resize.tsx` (`useSidebarWidth`) |
| SP-FR-231 | The scroll position and the local state of a page (an open "Advanced" fold) when the Project selection changes. The prototype makes the page content new, so the folds close. | A short way to reset fixture state. | page-registry (`key`) |
| SP-FR-232 | The Project picker with real Project records: no Project (only the machine item), many Projects (a menu that scrolls), a Project that is removed while it is selected. | Three fixture Projects. | `S/SettingsScopeSentence.tsx`, `S/useSettingsProjectGroups.ts` |
| SP-FR-233 | Problem states with no fixture: a Settings file of a Project in the Data folder that does not parse (the code path exists, no fixture uses it); a file that Cogwork cannot read; a parse error with no line. | The fixtures break only the machine file and one Project file. | Cogwork |
| SP-FR-234 | The place of the focus when Settings opens and when it closes. | The prototype sets none. | Cogwork |
| SP-FR-235 | Nothing to make. This row asked for one display of a problem and one word set. The maintainer picked them, and the branch has only these now. | Done on the branch. | SP-D15, SP-D16 |
| SP-FR-236 | The removal of the prototype parts: the prototype bar, the fixtures, the hash helper for the place. | Tools of the prototype. | Cogwork |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-FR-237 | Settings takes the full window, with the settings sidebar in the place of the thread sidebar. In t3code it is a dialog on a dim background. | SP-D8 |
| SP-FR-238 | No header bar, no breadcrumb "Settings › &lt;page&gt;", no X button with "Close (Esc)". A page starts with its title. "Back to app" is in the sidebar. | SP-D8 |
| SP-FR-239 | The sidebar of Settings has a resize handle, and its width is the width of the chat sidebar. | SP-D9 |
| SP-FR-240 | The sidebar is always open, with no toggle and no icon rail. No right panel. | SP-D14 |
| SP-FR-241 | A row has no mark for the source of its value, and no view of the chain of sources. t3code has an icon with a tooltip and a popover (`S/SettingInheritance.tsx`). The reset button is the only sign of a value of the Project. | SP-D1 |
| SP-FR-242 | The order of the sources is Project, Project file, machine, default. In t3code a machine value has priority over the file of the project. | ADR 0062 (SET-20) |
| SP-FR-243 | A search result shows "Page › Section" below its title. t3code shows only the page. | ADR 0062 (SET-09) |
| SP-FR-244 | The search index is made from the Setting definitions and the page layout. t3code has a list written by hand. | ADR 0062 (SET-09) |
| SP-FR-245 | The picker has one menu. t3code also has a menu for the environment and a menu for the checkout. | Cogwork has one machine, and a Project is one folder. |
| SP-FR-246 | The menu of the picker has no second line, no pin, and no search field. | A second line is for more than one environment. The others are not built. |
| SP-FR-247 | A setting that a Project cannot override stays in the Project view, read-only, with a tooltip. t3code hides some of these rows. | ADR 0062 (SET-19) |
| SP-FR-248 | The reset at the machine level shows when the key is in the file. t3code shows it when the value is different from the default. | A reset removes the key (SET-10). A key with the default value is still in the file. |
| SP-FR-249 | "Open" of a Settings file is a row in a section "Files": one on General, two on Projects. t3code has only "Open keybindings.json" on Keybindings. | SP-D4, SET-15 |
| SP-FR-250 | Settings shows the problems of a Settings file: four kinds, with the file, the key and the reason. t3code has no model of a problem. | ADR 0062 (SET-08, SET-24) |
| SP-FR-251 | A file that does not parse keeps its last good values and makes the controls of its level read-only. t3code uses the defaults. | ADR 0062 (SET-24) |
| SP-FR-252 | "Restore device defaults" has the words "Restore machine defaults". | "Device" is not a term of Cogwork. |
| SP-FR-253 | The nav has four groups and the pages of Cogwork: "Harnesses" in the place of "Providers", "Source control & issues" as one page, and no group "Connections". | The page list of ticket #1739. |
| SP-FR-254 | Each control is a component of `@cogwork/ui`: the search field is an `InputGroup`, and each select item is in a `SelectGroup`. | SP-D5 |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| The source mark on a row and its tooltip ("Built-in default", "Inherited from …") | Reject | SP-D1 |
| The chain view (the popover with "Project / Machine / Default", "Overridden by", "Reset it / Reset all") | Reject | SP-D1 |
| The count of Projects with their own value on a machine row | Reject | SP-D1 |
| The breadcrumb in the header and the X button "Close (Esc)" | Reject | SP-D8 |
| The dialog form: the dim background, a click outside closes | Reject | SP-D8 |
| The menu for the environment in the picker, with "All environments" | Reject | Cogwork has one machine. |
| The menu for the checkout in the picker | Reject | A Project is one folder (ADR 0049). |
| The state "Mixed across selected environments" of a row and of a control | Reject | One machine. |
| The notice "… is not available for the selected target" after a search jump | Reject | It is for a setting of one environment. The gap for a Project is in the first table of this file. |
| "Managed by &lt;organization&gt;" on a row, from an administrator policy | Reject | Multi-user is out. |
| "This connection lacks permission to change settings…" and "Reconnect … to change its settings" | Reject | Remote environments are out. |
| The sign-in block at the foot of the sidebar (T3 Connect) | Reject | Not a feature of Cogwork. |
| The pages Voice, SnapShots, Browser, Devices, Scheduled tasks, Environments, Sharing & access, Maintenance, Labs | Defer | The page list of the ticket does not have them. |
| The page Secrets | Defer | SE-02 (Later). The table of pages has its label and icon, and no nav group has it. |
| The icon rail of the sidebar on a narrow window, and the toggle of the sidebar | Reject | SP-D14. The narrow window is SP-FR-259. |
| Tools and Secrets show in the nav and in the search only when a server feature is on | Reject (Tools), Defer (Secrets) | Tools always shows (SP-TO-130). Secrets is SE-02 (Later). |
| The search field and the pin in a picker with more than 6 projects | Defer | PJ-10. Needed with many Projects. |
| The icon of the project in the picker | Defer | The picker shows a folder icon for each Project. See "Still open". |
| The row "Project grouping" on General | Reject | It combines repositories across environments. |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q4 | Does a machine-only page hide the Project picker? | Yes: General, Appearance, Chat, Diffs & pull requests and About hide it and show the machine level. Keybindings shows it, and the selection changes nothing there (SP-D2). |
| SP-Q5 | Does a row that a Project cannot override show read-only, or hide? | It shows read-only, at 50 % strength, with the tooltip. |
| SP-Q6 | Where is "Open settings file"? | SP-D4: a row in the section "Files". General has the machine file. Projects, for a selected Project, has the Project file and the Settings file of the Project. The problem banner also has an open button for each file. |
| SP-Q7 | Does the machine level show the problems of the Project files of all Projects? | No. Only the files of the selected level. With the machine selected, a bad Project file shows nowhere. |
| SP-Q8 | Where does a person see an unknown key in display B? | Gone: SP-D16. In the banner, an unknown key is a line of its file with no link. |
| SP-Q9 | Can a reset remove a key whose value is not valid? | Yes. The reset button shows and removes the key. |
| SP-Q10 | Does "Overridden by" list a Project whose Project file sets the key? | Gone: SP-D1 |
| SP-Q11 | Does the chain view show a line for an absent Project file? | Gone: SP-D1 |
| SP-Q12 | Is "Restore machine defaults" on General in the product? | Yes. The button is in the header of General. It removes the keys of General from the machine file. |
| SP-Q13 | Is Settings a dialog or a page? | SP-D8: a page that takes the full window. |
| SP-Q15 | When does the machine reset show? | When the key is in the file, also with the default value. |
| SP-Q1 | Which word set: A, B or C? | SP-D15: set A, the t3code words ("Applying settings for", "All projects"). |
| SP-Q3 | "Reset to inherited value" (t3code) or "Reset to inherited" (ADR 0062)? | SP-D15: "Reset to inherited value". This changes the words of ADR 0062. |
| SP-Q14 | Which words for the Settings file of a Project in the Data folder? | SP-D15: "Project settings". |
| SP-Q2 | Which display of a problem: A, B or C? | SP-D16: display A, a banner at the top of the page and warning text at the row. |
| SP-FR-255 | The file names: `.json` or `.jsonc`? | `.jsonc`. The maintainer decided it on 2026-12-17 (#1738): `settings.jsonc`, `keybindings.jsonc`, `projects/<ProjectId>/settings.jsonc`, `.cogwork/settings.jsonc`. This changes the table "A file for each Scope" of ADR 0062. |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

The prototype shows no single answer for these.

| ID | Question | What the prototype does |
| --- | --- | --- |
| SP-FR-256 | After SP-D1 a value from the Project file looks the same as a default. Review 1 says that the maintainer did not confirm this consequence. ADR 0062 still says "A row shows one of four sources". | No row shows the source. |
| SP-FR-257 | Does the Project picker show the icon of the Project (the Projects page lets a person choose one)? | A folder icon for each Project. |
| SP-FR-258 | Which page opens when Settings opens, and is the selected Project kept after Settings closes? | General and the machine, each time. |
