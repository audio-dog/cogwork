# Catalog of the Settings pages prototype: the frame, decisions

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file continues `settings-pages-prototype-catalog-frame.md`, which has the rows SP-1 to SP-74. No person looked at the frame in a running app. The prototype bar shows only in a dev build.

The frame also has two sample pages, General and Worktrees, which prove the row and the selector. Their rows are not in this catalog.

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-75 | The chain view has the order Project, Project file, machine, default. t3code has Project, environment, `t3.json`, default. | ADR 0062 (SET-20): the Project file has priority over the machine value. |
| SP-76 | A search result shows "Page › Section" below its title. t3code shows only the page. | ADR 0062 (SET-09). |
| SP-77 | The search index is made from the Setting definitions and the page layout. t3code has a list of about 180 titles, written by hand. | ADR 0062 (SET-09). |
| SP-78 | The selector has one menu. t3code has also a menu for the environment and a menu for the checkout. | Cogwork has one machine, and a Project is one folder. |
| SP-79 | The menu of the selector shows no second line, no pin, no icon of the Project, and no search field for a long list. | A second line is for more than one environment. The others are not built. |
| SP-80 | A setting that a Project cannot override stays in the Project view, read-only. t3code hides some of these rows ("Worktree location"). | ADR 0062 (SET-19): each other setting is read-only in the Project view. |
| SP-81 | The reset at the machine level shows when the key is in the file. t3code shows it when the value is different from the default. | A reset removes the key (SET-10). A key with the default value is still in the file. |
| SP-82 | The warning colour of the source mark means that a source of the row has a problem. In t3code it means that the value is different between environments. | Cogwork has one machine, so "mixed" does not occur. |
| SP-83 | The chain view lists the problems of the row. | t3code has no model of a problem. |
| SP-84 | The chain view has no line for the Project file when the Project has no Project file. | A line that can never have a value gives no information. |
| SP-85 | "Overridden by" also lists a Project whose Project file sets the key, with "Project file" below its name. The reset links do not change these. | The Project file also changes the value for that Project, and Cogwork cannot write it (PF-17). |
| SP-86 | The heading of the chain view is the level: "This machine" or the name of the Project. t3code shows the name of the environment. | Cogwork has one machine. |
| SP-87 | Keybindings does not show the selector. In t3code it does. | The keybindings are for the machine only (SET-12). |
| SP-88 | Settings is a full route, drawn as the panel of t3code on a dim background. In t3code it is a dialog on top of the chat, and a click outside it closes it. | The prototype has its own route. The build can make it a dialog. |
| SP-89 | "Open settings file" is in the header of each page. t3code has only "Open keybindings.json", on the Keybindings page. | t3code has no button for `settings.json`. SET-15 requires a command that opens a file. |
| SP-90 | The action shows a line in the header, not a toast. | The UI package has no toast. The action opens nothing in the prototype. |
| SP-91 | The number control is a plain number field. t3code holds a new number as a draft until the person confirms it. | The UI package has no number field with steps. |
| SP-92 | The sidebar has no narrow form with icons only. | Not built. |
| SP-93 | "Restore device defaults" has the words "Restore machine defaults". | "Device" is not a term of Cogwork. |
| SP-94 | A file that does not parse keeps its last good values and makes the controls read-only. t3code uses the defaults. | ADR 0062 (SET-24). |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
| --- | --- | --- |
| The menu for the environment in the selector, with "All environments" | Reject | Cogwork has one machine. |
| The menu for the checkout in the selector | Reject | A Project is one folder (ADR 0049). |
| The state "Mixed across selected environments" of a row and of a control | Reject | One machine. |
| The notice "… is not available for the selected target" after a search jump | Reject | It is for a setting of one environment. |
| "Managed by <organization>" on a row, from an administrator policy | Reject | Multi-user is out. |
| "This connection lacks permission to change settings…" and "Reconnect … to change its settings" | Reject | Remote environments are out. |
| The sign-in block at the foot of the sidebar (T3 Connect) | Reject | Not a feature of Cogwork. |
| The pages Voice, SnapShots, Browser, Devices, Scheduled tasks, Environments, Sharing & access, Maintenance, Labs | Defer | The page list of the ticket does not have them. The other catalogs decide each one. |
| Tools and Secrets show only when a server feature is on (ST-01) | Defer | The frame always shows them. |
| A search result for each keybinding command | Defer | The Keybindings page of this prototype decides it (ST-03). |
| The icon rail of the sidebar on a narrow window | Defer | A desktop window is wide. |
| The search field and the pin in a selector with more than 6 projects | Defer | PJ-10. Needed with many Projects. |
| The second scroll after the "Advanced" fold opens | Defer | Polish for the build. |
| The row "Project grouping" on General | Reject | It combines repositories across environments. |

## Open, for the maintainer

| ID | Question | What the prototype does |
| --- | --- | --- |
| SP-Q1 | Which set of words for the two levels and the four sources: A, B or C (SP-53 to SP-74)? | It has the three sets. A is the default. |
| SP-Q2 | Which display of a problem: A (banner), B (mark and count) or C (list)? A mix is possible, for example the list of C with the mark of B. | It has the three variants. A is the default. |
| SP-Q3 | ADR 0062 says "Reset to inherited". t3code says "Reset to inherited value". Which one? | A has the words of t3code. B has the words of the ADR. |
| SP-Q4 | Does a machine-only page (General, Appearance, Chat, Diffs & pull requests, Keybindings, About) hide the selector, as in t3code? The other option is to show the selector and make each row read-only for a Project. | It hides the selector, and the page shows the machine level. |
| SP-Q5 | Does a row that a Project cannot override show read-only on a page with the selector (SP-80), or does it hide, as in t3code? | It shows read-only, with the tooltip. |
| SP-Q6 | Where is "Open settings file": the header of each page (SP-43), a row on General, or only a command of the palette? For a Project, which file does it open: the file in the Data folder, the Project file, or a menu with the two? | The header button opens the file that the page writes. The Project file has a button only in a problem display. |
| SP-Q7 | Does the machine level show the problems of the Project files of all Projects, or only of the selected Project? | Only the files of the selected level. With "All projects" a bad Project file shows nowhere. |
| SP-Q8 | An unknown key has no row. Where does a person see it in variant B? | In the foot of the sidebar, as a line for the file. |
| SP-Q9 | A reset removes a key whose value is not valid. Is this permitted, when Cogwork "never deletes what a person wrote" (SET-08)? | The reset button shows and removes the key. |
| SP-Q10 | Does "Overridden by" list a Project whose Project file sets the key (SP-85)? | Yes, with "Project file" below the name, and no reset for it. |
| SP-Q11 | Does the chain view show a line for the Project file when the Project has none (SP-84)? | No. |
| SP-Q12 | Is "Restore machine defaults" on General in the product? It removes many keys with one click and has no undo. | The button is there, as in t3code. |
| SP-Q13 | Is Settings a dialog on top of the chat, as in t3code, or a page? | It looks like the dialog. It is a route with no chat behind it. |
| SP-Q14 | The name of the Settings file of a Project in the Data folder has no short term (SP-74). Which words does a person see for it? | "Project settings" (A), "Settings file of this Project" (B), "Settings file of the Project" (C). |
| SP-Q15 | Does the machine reset show when the key is in the file (SP-81), or only when the value is different from the default, as in t3code? | When the key is in the file. |
