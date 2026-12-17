# Catalog of the Settings pages prototype: the frame

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The frame is the part that each Settings page uses: the shell, the sidebar, the search, the Project selector, the row, the source mark, the resets, and the display of a problem. No person looked at the frame in a running app. State "W" means that the code path is complete and the type check passes.

Terms: a **level** is the machine or one Project. A **source** is the place that gives a value: the default, the machine Settings file, the Project file, or the value that a person set for the Project in the app. The **chain** is the list of the sources of one setting, from high to low. The **prototype bar** is the floating bar at the bottom of the window. It shows only in a dev build, and it is not part of the design.

Source files are in `.repos/t3code/apps/web/src/components/settings/` unless the cell says a different path.

## The shell and the way back

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-1 | Settings opens as a large panel in the middle of the window, on a dim background. The panel has a sidebar at the left, and a header and a page at the right. | C | ST-01 | `../AppRouteModal.tsx`, `routes/_chat.settings.tsx` | W |
| SP-2 | The header shows "Settings › General", with the name of the open page. | C | ST-01 | `SettingsBreadcrumb.tsx` | W |
| SP-3 | The header has a button with an X. Its tooltip is "Close (Esc)". It goes back to the chat. | C | ST-01 | `../AppRouteModal.tsx` | W |
| SP-4 | The Escape key goes back to the chat. It does nothing while a menu or a popover is open, or while the search field has text. | C | ST-01 | `../AppRouteModal.tsx` | W |
| SP-5 | On General only, the header has the button "Restore machine defaults". It removes each value of the page from the machine Settings file. It is off when no value is set. | C | ST-01, SET-10 | `routes/_chat.settings.tsx` ("Restore device defaults") | W |
| SP-6 | The Settings icon of the chat sidebar opens this route. | C | ST-01 | Cogwork | W |

## The sidebar and the search

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-7 | The sidebar lists the pages in five groups. Three groups show a heading: "Agents", "Code", "Connections". | C | ST-01 | `SettingsSidebarNav.tsx`, `settingsSearch.ts` | W |
| SP-8 | The pages: General, Appearance, Chat, Diffs & pull requests, Keybindings; Harnesses, Tools, Threads; Projects, Source control & issues, Worktrees; Secrets; About, Archive. Each has an icon. | C | ST-01 | `settingsSearch.ts` (`ALL_SETTINGS_NAV_GROUPS`) | W |
| SP-9 | The open page has a highlight. The Up, Down, Home and End keys move the focus between the page entries. | C | ST-01 | `settingsSectionNavigation.ts` | W |
| SP-10 | A search field is at the top, with the placeholder "Search" and the key hint "/". The "/" key and Cmd+F (Ctrl+F) put the cursor in it. | C | ST-01, SET-09 | `SettingsSidebarNav.tsx` | W |
| SP-11 | While the field has text, a list of results replaces the page list. Each result shows the icon of its page, the title of the setting, and "Page › Section" below it. | C | ST-01, SET-09 | `SettingsSidebarNav.tsx` | W |
| SP-12 | The search matches the title, the key of the setting, the page, the section and hidden search words. A match in the title comes first. | C | SET-09 | `settingsSearch.ts` (`searchSettings`) | W |
| SP-13 | Up and Down move the highlight and go round at the ends. Enter opens the result. The pointer also moves the highlight. | C | ST-01 | `SettingsSidebarNav.tsx` | W |
| SP-14 | Escape, or the X button in the field, removes the text. With no match the list shows "No settings found". | C | ST-01 | `SettingsSidebarNav.tsx` | W |
| SP-15 | A result opens its page, scrolls the row to the middle, gives the row the focus, and shows a ring on the row two times (650 ms each). The ring does not show when the system asks for less motion. | C | SET-09 | `settingsLayout.tsx`, `apps/web/src/index.css` (`settings-search-target-pulse`) | W |
| SP-16 | A result for a row in a closed "Advanced" fold opens the fold first. | C | SET-09 | `AdvancedSettings.tsx` | W |
| SP-17 | The search index is made from the table of Setting definitions and from the layout of the pages. No list is written by hand. A row with no definition gets a result through an entry in the layout of its section. | C | SET-09, SET-01 | Cogwork | W |

## The Project selector

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-18 | A sentence is at the top of a page: "Applying settings for" and a menu button. The button shows "All projects" or the name of a Project. | S | PJ-10, SET-18 | `SettingsScopeSentence.tsx` | W |
| SP-19 | The menu lists "All projects", a line, and each Project with a folder icon. A check shows the selection. | S | PJ-10 | `SettingsScopeSentence.tsx` | W |
| SP-20 | The selection stays when a person opens a different page. It is in the address of the route. | S | PJ-10 | `settingsScopeNavigation.ts` | W |
| SP-21 | General, Appearance, Chat, Diffs & pull requests, Keybindings and About do not show the sentence. These pages always show and change the machine level. | C | PJ-10, SET-19 | `SettingsScopeSentence.tsx` (`SETTINGS_DEVICE_ONLY_PATHS`) | W |

## The row and its controls

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-22 | A section has a title, and a box with one row for each setting. A line divides the rows. | C | ST-01 | `settingsLayout.tsx`, `SettingsGroup.tsx` | W |
| SP-23 | A row shows the title, then the reset button, then the source mark. The description is below. A status line can show below the description. The control is at the right, or below when the row is narrow. | C | ST-01 | `settingsLayout.tsx` (`SettingsRow`) | W |
| SP-24 | A switch control for an on or off value. | S | SET-01 | `SettingsPanels.tsx` | W |
| SP-25 | A select control for one value of a list. The button shows the label of the value. | S | SET-01 | `SettingsPanels.tsx` | W |
| SP-26 | A text control. It saves when the cursor leaves the field. | S | SET-01 | `BranchNamingSettings.tsx` | W |
| SP-27 | A number control for a count of days: a number field, the word "days", and a switch. With the switch off the row shows "Off". | S | SET-01 | `StorageSettings.tsx` (`RetentionControl`) | W |
| SP-28 | A row can put its control below the text, for example a large text field. | C | ST-01 | `BranchNamingSettings.tsx` | W |
| SP-29 | A section can end with the fold "Advanced", closed at the start. | C | ST-01 | `AdvancedSettings.tsx` | W |
| SP-30 | The description or the status line of a row can change with the value. | C | ST-01 | `StorageSettings.tsx` | W |

## The source mark and the chain view

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-31 | The source mark is a small layers icon after the title. Its tooltip names the source of the value. | S | PJ-10, SET-10, SET-18 | `SettingInheritance.tsx` | W |
| SP-32 | Three states. At the machine level the icon shows only when the pointer is on the row, or the row has the focus. For a Project the icon always shows. The icon has the primary colour when the value is set for the Project in the app. | S | PJ-10 | `settingsLayout.tsx`, `SettingInheritance.tsx` | W |
| SP-33 | The tooltip for a Project is one of "Overridden for this project", "Inherited from the Project file", "Inherited from machine", "Built-in default". | S | SET-10 | `settingsLayout.tsx` | W |
| SP-34 | The tooltip for the machine is "Set on the machine" or "Built-in default". When a Project has its own value, the text gets " · 1 project override" (or "2 project overrides"), and the icon always shows. | S | PJ-10 | `SettingInheritance.tsx` | W |
| SP-35 | A click opens the chain view: a heading with the level, then one line for each source with its value. The lines for a Project are "Project", "Project file", "Machine", "Default". The line of the source that applies has a background and a check. A source with no value shows "Inherits". | S | PJ-10, SET-10, SET-20 | `SettingInheritance.tsx` | W |
| SP-36 | At the machine level the chain view lists "Overridden by": each Project with its own value, and that value. A click on a Project selects it. | S | PJ-10 | `SettingInheritance.tsx` | W |
| SP-37 | "Reset it" (one Project) or "Reset all" removes the values that a person set for those Projects in the app. | S | PJ-10, SET-10 | `SettingInheritance.tsx` | W |

## The two resets

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-38 | At the machine level, a row whose key is in the machine Settings file shows a small button with a back arrow. Its tooltip is "Reset to default". It removes the key from the file. | S | SET-10 | `settingsLayout.tsx` (`SettingResetButton`) | W |
| SP-39 | For a Project, a row whose value a person set in the app shows the same button. Its tooltip is "Reset to inherited value". It removes the key from the Settings file of the Project. | S | SET-10, PJ-10 | `settingsLayout.tsx` | W |
| SP-40 | After a reset the focus stays on the row. | C | ST-01 | `settingsLayout.tsx` | W |

## The read-only state

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-41 | For a Project, a setting that a Project cannot override shows its control at half strength. The control does not react. Its tooltip is "Saved on this machine. Select All projects to change it." The row has no reset button. | S | SET-19 | `settingsLayout.tsx` (`inertControl`) | W |
| SP-42 | When the Settings file of the level does not parse, each control of that level is in the same state. The tooltip is "settings.jsonc does not parse. Repair the file to change this setting." | S | SET-24 | Cogwork | W |

## The "Open settings file" action

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-43 | The header has an icon button with braces. Its tooltip is "Open settings.jsonc" at the machine level, and "Open projects/<ProjectId>/settings.jsonc" for a Project. | S | ST-32, SET-15 | `KeybindingsSettings.tsx` ("Open keybindings.json") | S |
| SP-44 | A click shows "Opened settings.jsonc" in the header for 4 seconds. The prototype opens no file. | S | ST-32 | Cogwork | S |
| SP-45 | Each file in a problem display has the same button, also for the Project file: "Open .cogwork/settings.jsonc". | S | ST-32, PF-16 | Cogwork | S |

## A problem in a Settings file (three variants)

The prototype bar has the cycler "Problem" (A, B, C) and the menu "Files". The menu breaks and repairs the machine Settings file and the Project file of the Project "billing-api". The address has `?problem=A`, `B` or `C`.

The kinds of problem: the file does not parse; a key that Cogwork does not know; a key that the file cannot hold; a value that is not valid. In each variant the bad value is ignored and the next source applies. In each variant the chain view of the row lists the problem, and the source mark has the warning colour.

| ID | Item | Sys | Serves | Source | State |
| --- | --- | --- | --- | --- | --- |
| SP-46 | A file that does not parse keeps its last good values. The text is "settings.jsonc does not parse (line 14). Comma expected. Cogwork uses the last values that it read, and does not write to the file until it is repaired." | S | SET-24 | Cogwork | W |
| SP-47 | A bad value gives the text "<value> is not valid. Expected <the permitted values>. The value is ignored." | S | SET-08 | Cogwork | W |
| SP-48 | An unknown key gives "Cogwork has no setting with this key. The key is ignored." A key that the file cannot hold gives "This file cannot hold this setting. The key is ignored." | S | SET-08, PF-16 | Cogwork | W |
| SP-49 | Variant A, banner. A warning box at the top of each page has the count ("3 problems"), then each file with its problems and its open button. A problem of a setting has the link "Show the setting", which jumps to the row. The row also shows the problem as warning text below its description. | S | SET-08, SET-24, PF-16 | Cogwork | W |
| SP-50 | Variant B, mark and count. A warning icon is after the source mark of the row, and its tooltip has the text. The page entry in the sidebar shows the count of its rows with a problem. The foot of the sidebar lists each file that has a problem with no row (a parse error, an unknown key); a click opens the file. | S | SET-08, SET-24, PF-16 | Cogwork | W |
| SP-51 | Variant C, list. The sidebar gets the entry "Problems" with a count, above the pages, only while a problem exists. It opens a page with each file, its problems, its open button and the links "Show the setting". The row also shows the warning text. | S | SET-08, SET-24, PF-16 | Cogwork | W |
| SP-52 | For a Project, the display has the problems of three files: the Settings file of the Project, the Project file, and the machine Settings file. | S | PF-16 | Cogwork | W |

## The three sets of words

The prototype bar has the cycler "Words". The address has `?words=A`, `B` or `C`. Each label of the selector, the tooltips, the chain view and the resets comes from one table. A is t3code with the smallest change. B names the two levels. C names the files.

| ID | Place | A | B | C |
| --- | --- | --- | --- | --- |
| SP-53 | Sentence of the selector | Applying settings for | Settings for | Showing the settings of |
| SP-54 | The machine level in the selector | All projects | This machine | Every Project |
| SP-55 | Heading of the chain view, machine level | This machine | This machine | Every Project |
| SP-56 | Chain line: value set for the Project | Project | This Project | Your value for this Project |
| SP-57 | Chain line: Project file | Project file | Project file | Project file |
| SP-58 | Chain line: machine | Machine | This machine | Your Settings file |
| SP-59 | Chain line: default | Default | Default | Default |
| SP-60 | Chain value of a source with no value | Inherits | Not set | — |
| SP-61 | Tooltip: set for the Project | Overridden for this project | Set for this Project | You set this for this Project |
| SP-62 | Tooltip: from the Project file | Inherited from the Project file | From the Project file | The Project file sets this |
| SP-63 | Tooltip: from the machine, seen in a Project | Inherited from machine | From this machine | Your Settings file sets this |
| SP-64 | Tooltip: set, seen at the machine level | Set on the machine | Set for this machine | Your Settings file sets this |
| SP-65 | Tooltip: default | Built-in default | Default | No source sets this. The default applies. |
| SP-66 | Count of Projects with their own value | 1 project override / 2 project overrides | 1 Project has its own value / 2 Projects have their own value | 1 Project uses a different value / 2 Projects use a different value |
| SP-67 | Heading of that list | Overridden by | Projects with their own value | Projects that use a different value |
| SP-68 | Its reset links | Reset it / Reset all | Reset it / Reset all | Remove it / Remove all |
| SP-69 | Reset, machine | Reset to default | Reset to default | Remove from your Settings file |
| SP-70 | Reset, Project | Reset to inherited value | Reset to inherited | Remove your value for this Project |
| SP-71 | Header button of General | Restore machine defaults | Reset this machine to defaults | Remove all values of this page |
| SP-72 | Tooltip of a read-only control | Saved on this machine. Select All projects to change it. | A Project cannot change this setting. Select This machine to change it. | This setting has one value for every Project. Select Every Project to change it. |
| SP-73 | Name of the machine file in a problem | Settings file | Settings file of this machine | Settings file |
| SP-74 | Name of the file of the Project in the Data folder | Project settings | Settings file of this Project | Settings file of the Project |

The words of a problem (SP-46 to SP-51) are the same in A, B and C.

The other parts of this catalog are in `settings-pages-prototype-catalog-frame-decisions.md`: the differences from t3code, the rows left out, and the open questions.
