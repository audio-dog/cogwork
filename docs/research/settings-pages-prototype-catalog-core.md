# Catalog of the Settings pages prototype: General, Chat, Diffs & pull requests

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- Path short forms in the Source column: `SP` = `settings/SettingsPanels.tsx`. `AP` =
  `settings/AppearanceSettingsPanel.tsx`. `TY` = `settings/TypographySettings.tsx`. `TS` =
  `settings/ThemeSettings.tsx`. `SR` = `settings/SidebarRowLayoutRow.tsx`.
- No row on these four pages can have a Project override. The pages have no Project selector.
- A row that the frame builds from a Setting definition has a reset button, a source mark and a search
  target. The source mark shows which file gives the value.
- "(default X)" in the Item column gives the value of a new machine.
- The Appearance page (SP-111 to SP-147) is in `settings-pages-prototype-catalog-core-appearance.md`. The
  three tables at the end of this file are for all four pages.
- No person looked at these pages in the running app. The type check passes.

## General

### Notifications

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-100 | "Thread notifications": a select with "Off", "Notifications only", "Sound only", "Notifications with sound" (default Off). Description: "System alerts when a thread finishes, fails, or needs input or approval. Applies to this device while Cogwork is open." | C | NO-01 | `settings/NotificationSettings.tsx:26` | W |
| SP-101 | "In-app notifications": a switch (default off). Description: "Show a toast when another thread finishes, fails, or needs input or approval while this app has focus." | C | NO-04 | `SP:888` | W |

### Sidebar

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-102 | "Project order": a select with "Last user message", "Created at", "Manual" (default Last user message). Description: "Order of projects in the sidebar project picker and command palette." | C | PJ-16 | `SP:943` | W |
| SP-103 | "Working section": a switch (default on). Description: "Fold working and monitoring threads into a Working section. They return to the top of the inbox when they need you." | C | TH-13 | `SP:983` | W |

### Confirmations

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-104 | "Unpin confirmation": a switch (default off). Description: "Ask before unpinning a thread from the pinned section." | C | TH-44 | `SP:1017` | W |
| SP-105 | "Archive confirmation": a switch (default off). Description: "Require a second click on the inline archive action before a thread is archived." | C | TH-44 | `SP:1042` | W |
| SP-106 | "Delete confirmation": a switch (default on). Description: "Ask before deleting a thread and its chat history." | C | TH-44 | `SP:1069` | W |
| SP-107 | "Terminal close confirmation": a switch (default on). Description: "Ask before closing terminals and stopping their running processes." | C | TE-09 | `SP:1094` | W |

### Display

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-108 | "Show usage consumed": a switch (default off). Description: "Fill usage limit bars from 0% to 100% used instead of draining the remaining allowance." | C | US-09 | `SP:1165` | W |
| SP-109 | "Time format": a select with "System default", "12-hour", "24-hour" (default System default). Description: "System default follows your browser or OS clock preference." | C | TL-12 | `SP:1239` | W |

### Background activity

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-110 | "Keep awake while agents work": a switch (default on). Description: "Stop the computer from going to sleep while agents are working, and let it sleep once they finish. Closing a laptop lid still puts it to sleep." The switch changes only the value. | S | AU-16 | `SP:2470` | W |

## Chat

### Composer

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-148 | "Rich text composer": a switch (default on). Description: "Show formatted Markdown as you type." | C | CO-01 | `SP:1303` | W |
| SP-149 | "Send shortcut": a select with "Enter", "⌘ + Enter for multiline prompts", "⌘ + Enter always" (default Enter). The key is "Ctrl" on other systems. Description: "Choose when Enter sends a prompt or inserts a new line" | C | CO-22 | `SP:1329` | W |
| SP-150 | Advanced › "Show skills in slash menu": a switch (default on). Description: "Also include skills in the / command menu. Skills always appear when you type $." | C | MS-06 | `SP:1376` | W |

### Follow-ups

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-151 | "Follow-up behavior": a select with "Queue", "Steer" (default Steer). The description changes with the value of "Send shortcut". With Enter: "Queue follow-ups while the agent runs or steer the current run. Press ⌘ + Enter to do the opposite for one message." | C | TC-04 | `SP:1405` | W |

### Subagents and side chats

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-152 | "Open subagents and side chats in": a select with "Side panel", "Main view" (default Side panel). Description: "Where a click opens a subagent or a side chat. ⌘-click or middle-click opens it in the main view instead." The last words change to "in the side panel instead" for Main view. | C | ST-12 | `SP:1458` | W |

### Activity

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-153 | "Tool calls in chat": a select with "Show all", "Hide successful", "Hide all", "Zen" (default Show all). Description: "Hide the commands, edits, and searches agents run. Hide successful keeps failures. Zen shows only final answers. Approvals, questions, and errors always show." | C | SH-05 | `SP:1536` | W |

## Diffs & pull requests

### Diffs

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-154 | "Diff layout": a select with "Stacked", "Split" (default Stacked). Description: "Show diffs stacked or side by side. The toggle in the diff toolbar changes this too." | C | DI-03 | `SP:1737` | W |
| SP-155 | "Hide whitespace changes": a switch (default on). Description: "Set whether the diff panel ignores whitespace-only edits by default." | C | DI-03 | `SP:1771` | W |
| SP-156 | "Default diff file state": a select with "Expanded", "Collapsed" (default Collapsed). Description: "Start with files expanded or collapsed when opening diffs." | C | DI-03 | `SP:1796` | W |
| SP-157 | "Diff colors": a select with two color dots before the value, "Red & green (default)", "Blue & orange". The order of the dots turns for "Blue & orange". Description: "Choose colors for additions and deletions, including change counts." | C | DI-03 | `SP:1674` | W |

### Pull requests

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-158 | "Open subagents, pull requests, and changes panels proactively": a switch (default off). Description: "Open active subagents and linked pull requests first. Otherwise, open Changes for edits to at least 3 files or 50 lines." | C | DI-03 | `SP:1844` | W |

## Different from t3code, on purpose

| ID | What | Reason |
|---|---|---|
| SP-159 | "Keep awake while agents work" is on General, in a new last section "Background activity". | t3code has the row on its Maintenance page, in a section with that title. The four other sections of General do not fit the row. |
| SP-160 | "Working section" does not have the sentence "The boring sidebar in Labs has no Working section." | The Labs sidebar is TH-14, Later. |
| SP-161 | The standard theme card has the name "Cogwork", not "T3 Code". | Word rule: "T3 Code" becomes "Cogwork". |
| SP-162 | A theme card has only the action "Duplicate theme". No remove dialog and no toasts. | t3code gives the built-in cards only that action. Edit, export and remove are for custom themes, and the prototype has none. |
| SP-163 | The theme editor and the dialog "Add a theme" show a title and one line of text only. | Decision for this prototype. |
| SP-164 | "Thread details" has 14 items. "Machine load" is not there. "Environment and worktree" has the name "Worktree". | Machine load is RM-24, Later. Cogwork has one machine. |
| SP-165 | "Sidebar thread rows" does not have the chip "Environment" or the buttons "One environment" and "Multiple environments". | They serve remote access, which is out of scope. |
| SP-166 | The chip "Provider" has the name "Harness". | In Cogwork, a Harness runs the thread. See SP-Q100. |
| SP-167 | The preview in the "Sidebar thread rows" dialog draws simple sample rows. "Randomize" turns the order of four fixed samples. | t3code draws the real sidebar row with random samples. The prototype has no real sidebar row. |
| SP-168 | Chips move with the drag and drop of the browser. A drop on a lane puts the chip at the end. A drop on a chip puts it before that chip. There is no insertion mark. | t3code uses a drag library with measured positions. That is too much for a prototype. |
| SP-169 | The font family control is a text field only. It does not test if the font is installed or monospace. | t3code shows a font picker when the browser can list the fonts. The text field is its fallback. |
| SP-170 | The font previews are plain text in the font of the row. The terminal sample says "cogwork". | t3code uses the real composer, the real diff view and a real terminal. |
| SP-171 | The sliders use the standard browser slider with the primary color. | The frame does not have the slider styles of t3code. |
| SP-172 | The dots of "Diff colors" use fixed red, green, blue and orange. | Cogwork has no color tokens for diff additions and deletions. |
| SP-173 | "Open subagents and side chats in" does not have the words "or a thread on a linked environment". | Linked environments are RM-06, Out. |
| SP-174 | "Default diff file state" does not have the words "or a pull request's Code tab". | The pull request review is SC-04, Out. |
| SP-175 | Each row from a Setting definition shows a reset button when the settings file has a value for it. | The frame does this for all rows. t3code shows the button when the value is not the default, and has none on the two notification rows and on "Separate fonts". |
| SP-176 | "Thread notifications" does not ask for the system permission and does not show the three error texts. | An action with an effect outside the app changes only local state in the prototype. |
| SP-177 | The "Send shortcut" menu does not show a check icon in the item text. | The select of the frame has its own mark for the selected item. |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
|---|---|---|
| General › Sidebar › Navigation entries | Defer | TH-41, Later |
| General › Sidebar › Project grouping | Reject | PJ-15, Out |
| General › Confirmations › Quit shortcut | Defer | ST-18, Later |
| General › Display › Language | Defer | ST-10, Later |
| Appearance › Interface › Environment identification | Defer | It identifies the Dev and Nightly release tracks. The tracks are ST-14b, Later. |
| Appearance › Themes › cards for themes of the environment and for custom themes | Defer | The prototype has no custom themes. The import and the editor are shown only. |
| Chat › Screen reader › Screen reader announcements | Defer | ST-20, Later |
| Chat › Screen reader › Screen reader window title | Defer | ST-20, Later |
| Diffs & pull requests › Pull requests › Open pull requests in T3 Code | Reject | SC-14, Out |

## Open, for the maintainer

| ID | Question | What the prototype does |
|---|---|---|
| SP-Q100 | Is "Harness" the correct word for the sidebar row chip that t3code calls "Provider"? | It shows "Harness". |
| SP-Q101 | Does the built-in theme "T3 Chat" keep its name? The name is a product of a different company. | It keeps the name "T3 Chat". |
| SP-Q102 | Where does "Keep awake while agents work" go? Cogwork has no Maintenance page. | It is on General, in a new section "Background activity". |
| SP-Q103 | Does the section "Pull requests" keep its title? It has one row, and that row is also about subagents and changes. | It keeps the title "Pull requests". |
| SP-Q104 | Is "Worktree" the correct name for the thread details item that t3code calls "Environment and worktree"? Or does the item go? | It shows "Worktree", on by default. |
| SP-Q105 | The prompt sample text names two files of t3code ("surface.test.ts", "SettingsPanels.tsx"). Which sample text does Cogwork use? | It shows the t3code text. |
| SP-Q106 | Can the Project file hold the theme and the color scheme later? t3code keeps them out of its settings contract. | They are local state, not Setting definitions. They have no source mark. |
| SP-Q107 | Is "Keep awake while agents work" a machine setting that a Run reads (Sys S), or a thing of the app window (Sys C)? | The catalog marks it S. It is machine only. |
