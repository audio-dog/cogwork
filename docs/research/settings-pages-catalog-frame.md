# Settings pages catalog: the frame

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The **frame** is the part that each Settings page uses: the window, the sidebar, the search, the page header, the Project picker, the section, the row, the controls, the reset, the display of a problem, and the model of the data.

The files of this part:

| File | Content | IDs |
| --- | --- | --- |
| `settings-pages-catalog-frame.md` (this file) | The window and the shell. The sidebar nav. | SP-FR-1 to SP-FR-38 |
| `settings-pages-catalog-frame-search.md` | The search. The page header and the Project picker. | SP-FR-39 to SP-FR-75 |
| `settings-pages-catalog-frame-rows.md` | The section and the row. The control kinds of a Setting definition. | SP-FR-76 to SP-FR-108 |
| `settings-pages-catalog-frame-reset.md` | The reset. The read-only state. The "Advanced" fold. The "Files" rows. | SP-FR-109 to SP-FR-130 |
| `settings-pages-catalog-frame-problems.md` | The kinds of problem. The display of a problem (a banner and a row status). The prototype bar. The rejected displays B and C. | SP-FR-131 to SP-FR-146, SP-FR-157 to SP-FR-159 |
| `settings-pages-catalog-frame-words.md` | The words (set A). The model of the data. The rejected word sets B and C. | SP-FR-161 to SP-FR-205 |
| `settings-pages-catalog-frame-notes.md` | What the build must also make. Differences from t3code. Left out. Accepted questions. Still open. | SP-FR-206 to SP-FR-258 |
| `settings-pages-catalog-frame-audit-additions.md` | The rows that the audit of 2026-12-18 added: item rows, and more rows of "The build must also make". | SP-FR-259 to SP-FR-275 |
| `settings-pages-catalog-definitions.md`, `-definitions-2.md` | The table of each Setting definition, made by a script. | no IDs |

After the catalog was written, the maintainer picked the words of set A (SP-D15) and problem display A (SP-D16). Each item row gives only these. The rejected ones are in the tables "Rejected variants" of the words file and of the problems file. The IDs SP-FR-88, SP-FR-147 to SP-FR-156, SP-FR-160, SP-FR-176 and SP-FR-182 were rows of a rejected variant: they are not item rows now, and no new row has their number.

## How to read a row

- **Terms.** A **level** is the machine or one Project: it is what a page shows and changes. The **writable file** of a level is the file that a set and a reset change: the machine Settings file for the machine, and the Settings file of the Project in the Data folder for a Project. A **jump** is the move to one row after a search result or a link. The **prototype bar** is the floating bar at the bottom of the window: it is not part of the product.
- **Source.** `S/` is `.repos/t3code/apps/web/src/components/settings/`. The name in parentheses is the prototype file in `apps/desktop/src/renderer/src/components/`, without the prefix `settings-prototype-`: `(layout)` is `settings-prototype-layout.tsx`.
- **State.** W = works in the prototype. S = shown only.
- **Sizes** are the Tailwind classes of the code, with the value in pixels at a 16 px root.

## The window and the shell

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-FR-1 | Route of Settings | none | Settings is a route, `/settings-prototype`. It takes the full window: it is not a dialog on top of the chat. The route holds its place in three search params: `page`, `project`, `jump`. A param with a value that is not valid is ignored. Each change of a param replaces the history entry: a page change adds no step for "back". | not a setting: the place in the app | ST-01, SP-D8 | Cogwork; t3code has a dialog (`../AppRouteModal.tsx`). (`routes/settings-prototype.tsx`, provider) | W |
| SP-FR-2 | Page param | none | `page` is the id of a page: `general`, `appearance`, `chat`, `diffs`, `keybindings`, `harnesses`, `tools`, `threads`, `projects`, `source-control`, `worktrees`, `about`, `archive`. No value, or a value that is not in the sidebar, opens General. | not a setting: the place in the app | ST-01 | Cogwork (pages, provider) | W |
| SP-FR-3 | Entry to Settings | Tooltip and aria label: "Settings" | The gear icon button of the chat sidebar (ghost, icon size) opens the route. | not a setting | ST-01 | Cogwork (`layout-prototype-shell.tsx`) | W |
| SP-FR-4 | Layout of the window | Aria label of the main view: "Settings" | Two columns. The left column is the settings sidebar, in the place of the thread sidebar. The right column is the main view with the page. The main view is as high as the window (`h-svh`) and only the page inside it scrolls. The main view has no header bar, no breadcrumb and no close button. | not a setting | ST-01, SP-D8 | Cogwork: the model is the settings layout of the ChatGPT desktop app (shell) | W |
| SP-FR-5 | Drag region of the sidebar | none | An empty strip, 52 px high (`h-13`), at the top of the sidebar. A drag on it moves the window (`-webkit-app-region: drag`). The window controls of macOS are on it. | not a setting | ST-01, SP-D8 | Cogwork (sidebar) | W |
| SP-FR-6 | Drag region of the main view | none | An empty strip, 52 px high, at the top of the main view. A drag on it moves the window. The page starts below it. | not a setting | ST-01, SP-D8 | Cogwork (shell) | W |
| SP-FR-7 | Sidebar always open | none | The settings sidebar is always open. It has no toggle button. The shortcut that closes the chat sidebar (Cmd+B or Ctrl+B) has no effect here. A window less than 768 px wide is the exception (SP-FR-259). The open state of the chat sidebar does not change. | not a setting | SP-D14 | Cogwork (shell: `SidebarProvider open` with an `onOpenChange` that does nothing) | W |
| SP-FR-8 | No right panel | none | The right panel of the chat is not in Settings. No button and no shortcut opens it. | not a setting | SP-D14 | Cogwork (shell) | W |
| SP-FR-9 | Width of the sidebar | none | The width is the same value as the width of the chat sidebar: a change in Settings shows in the chat, and the reverse. Default 256 px. Minimum 208 px. Maximum: the window width minus 480 px for the main view. When the window gets narrower the width is clamped again. | not a setting: window state, in local storage with the key `cf.sidebarWidth` | SP-D9 | Cogwork (`sidebar-resize.tsx`: `useSidebarWidth`) | W |
| SP-FR-10 | Resize handle on the sidebar edge (button, not in the tab order) | Aria label: "Resize sidebar". Native title: "Drag to resize · double-click to reset" | A strip 8 px wide, as high as the window, centred on the right edge of the sidebar. The pointer is `col-resize`. On hover a line 1 px wide shows on the edge, in the border colour of the sidebar. A drag with the primary button changes the width 1:1 with the pointer, inside the limits of SP-FR-9. During the drag the width transition is off, the pointer stays `col-resize` in the full window, and no text can be selected. The release (or a cancelled pointer) saves the width. The handle does not show in the narrow form of the sidebar (SP-FR-259). No key changes the width (SP-FR-272). | not a setting: window state | SP-D9 | Cogwork (`sidebar-resize.tsx`: `SidebarResizeHandle`) | W |
| SP-FR-11 | Reset of the width | (the title of SP-FR-10) | A double-click on the handle removes the saved width. The width goes back to 256 px. | not a setting: window state | SP-D9 | Cogwork (`sidebar-resize.tsx`) | W |
| SP-FR-12 | "Back to app" (first row of the sidebar, a link in the form of a sidebar menu button) | "Back to app" | A left arrow icon and the text. It goes to the chat (`/layout-prototype` in the prototype). It is the only visible control that closes Settings. | not a setting | ST-01, SP-D8 | Cogwork: the ChatGPT desktop app (sidebar) | W |
| SP-FR-13 | Escape closes Settings | none | The Escape key goes to the chat, the same as SP-FR-12. First it removes the focus from the focused element. | not a setting | ST-01, SP-D8 | `../AppRouteModal.tsx` (shell: `CloseOnEscape`) | W |
| SP-FR-14 | Guard of Escape | none | Escape does not close Settings: (1) while a dialog, a menu or a listbox is open (the open select, the Project picker, a page dialog): the key closes that thing only; (2) when a control already used the key (`defaultPrevented`); (3) on a key repeat (a held key); (4) while the search field has text: the key removes the text (SP-FR-50). With the focus in the empty search field, Escape closes Settings. | not a setting | ST-01 | `../AppRouteModal.tsx` (shell: `closesSettings`) | W |
| SP-FR-15 | Tooltip timing | none | Each tooltip of Settings opens after 600 ms. It closes after 100 ms. After one tooltip closes, the next one opens with no delay for 400 ms. | not a setting | ST-01 | Cogwork (shell: `TooltipProvider`) | W |
| SP-FR-16 | Page scroll area | none | The page scrolls in the main view, below the drag region. The scrollbar gutter is reserved on the two sides (`scrollbar-gutter: stable both-edges`), so the page does not move sideways when the scrollbar shows. The content is centred, at most 896 px wide (`max-w-4xl`). Padding: 20 px at the sides (24 px from the `sm` width), 8 px at the top, 48 px at the bottom. The gap between the header, the banner and each section is 32 px. | not a setting | ST-01 | `S/settingsLayout.tsx` (`SettingsPageContainer`) (layout) | W |
| SP-FR-17 | A page starts new for each page and each level | none | The page content is made new when the page changes or the level changes. All state that a page holds locally (an open "Advanced" fold, an open editor, a text of a filter, a draft) goes back to its start. | not a setting | ST-01 | Cogwork (page-registry: `key`) | W |
| SP-FR-18 | Place kept across a reload (window URL hash) | none | The router has a memory history. The prototype writes each place to the hash of the window URL (`#/settings-prototype?page=…`), and a reload opens the same page and Project. A person or a test can write a place to the hash, and the app goes there. | not a setting | ST-01 | Cogwork (`store/workflow-editor-prototype-location.ts`, `router.tsx`) | S: a tool of the prototypes. The build must decide if a reload keeps the Settings page. |

## The sidebar nav

The sidebar has, from the top: the drag region, "Back to app", the search field, and the nav (or the search results). It has no foot.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-FR-19 | Nav landmark | Aria label: "Settings sections" | A `nav` element holds the groups. It scrolls by itself when the list is higher than the window. | not a setting | ST-01 | `S/SettingsSidebarNav.tsx` (sidebar) | W |
| SP-FR-20 | Nav groups | Visible headings: "Agents", "Code". Hidden headings (aria label only): "Preferences", "More" | Four groups in this order: Preferences, Agents, Code, More. The first and the last group show no heading. Each group has `role="group"` and its heading as its name. | not a setting | ST-01 | `S/settingsSearch.ts` (`ALL_SETTINGS_NAV_GROUPS`); the groups are those of Cogwork (pages: `settingsNavGroups`) | W |
| SP-FR-21 | Page entry "General" | "General" | Group Preferences, place 1. Icon: equalizer (`RiEqualizer2Line`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-22 | Page entry "Appearance" | "Appearance" | Group Preferences, place 2. Icon: palette (`RiPaletteLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-23 | Page entry "Chat" | "Chat" | Group Preferences, place 3. Icon: message (`RiMessage2Line`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-24 | Page entry "Diffs & pull requests" | "Diffs & pull requests" | Group Preferences, place 4. Icon: file edit (`RiFileEditLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-25 | Page entry "Keybindings" | "Keybindings" | Group Preferences, place 5. Icon: keyboard (`RiKeyboardLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-26 | Page entry "Harnesses" | "Harnesses" | Group Agents, place 1. Icon: robot (`RiRobot2Line`). | not a setting | ST-01 | `S/settingsSearch.ts` ("Providers") (pages) | W |
| SP-FR-27 | Page entry "Tools" | "Tools" | Group Agents, place 2. Icon: plug (`RiPlugLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-28 | Page entry "Threads" | "Threads" | Group Agents, place 3. Icon: question and answer (`RiQuestionAnswerLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-29 | Page entry "Projects" | "Projects" | Group Code, place 1. Icon: masonry layout (`RiLayoutMasonryLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-30 | Page entry "Source control & issues" | "Source control & issues" | Group Code, place 2. Icon: git branch (`RiGitBranchLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-31 | Page entry "Worktrees" | "Worktrees" | Group Code, place 3. Icon: node tree (`RiNodeTree`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-32 | Page entry "About" | "About" | Group More, place 1. Icon: information (`RiInformationLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-33 | Page entry "Archive" | "Archive" | Group More, place 2. Icon: archive (`RiArchiveLine`). | not a setting | ST-01 | `S/settingsSearch.ts` (pages) | W |
| SP-FR-34 | Form of a page entry (sidebar menu button) | (the label of the page) | The icon, then the label. A label that is too long for the width is cut with "…". A click opens the page and removes a pending jump. The page starts at its top. | not a setting | ST-01 | `S/SettingsSidebarNav.tsx` (sidebar: `PageNavGroup`) | W |
| SP-FR-35 | Active state of a page entry | none | The entry of the open page has the active background of a sidebar button and `aria-current="page"`. | not a setting | ST-01 | `S/SettingsSidebarNav.tsx` (sidebar) | W |
| SP-FR-36 | Keyboard movement between page entries | none | With the focus on a page entry: Down goes to the next entry, Up to the one before, Home to the first, End to the last. The movement crosses the groups. It stops at the ends: it does not go round. It does nothing with Alt, Ctrl or Cmd held. The entry that gets the focus scrolls into view. The keys only move the focus: Enter or Space opens the page. | not a setting | ST-01 | `S/settingsSectionNavigation.ts` (sidebar: `handleSettingsSectionKeyDown`) | W |
| SP-FR-37 | Page "Secrets" (no entry) | "Secrets" | The table of pages has "Secrets" with a key icon (`RiKey2Line`), with the Project picker, and with no section. No nav group has it, so no person can open it: `?page=secrets` opens General. | not a setting | ST-01 | `S/SecretsSettings.tsx` (pages) | S: the build must decide the page (see the notes file). |
| SP-FR-38 | Foot of the sidebar | none | The sidebar has no foot: nothing is below the nav. The foot was a part of problem display B, which is rejected. | not a setting | SP-D16 | Cogwork (sidebar) | W |
