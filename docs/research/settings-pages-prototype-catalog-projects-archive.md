# Catalog of the Settings pages prototype: Archive, and the notes for Projects and Archive

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The rows for the Projects page are in `settings-pages-prototype-catalog-projects.md`. That file explains the columns.

## Archive

### One section for each Project

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-698 | One section for each Project that has archived threads. The title is a folder icon and the name of the Project. With a Project selected, only its section shows. | C | TH-17 | `settings/ArchivedThreadsPanel.tsx:349-373` | W |
| SP-699 | One row for each thread: the title, and "Archived {time} · Created {time}". | C | TH-17 | `settings/ArchivedThreadsPanel.tsx:240-317` | S |
| SP-700 | Icon button "Unarchive" on each row (tooltip "Unarchive", aria label "Unarchive {title}"). The row goes from the list. | C | TH-17 | `settings/ArchivedThreadsPanel.tsx:32-47` | W |
| SP-701 | Icon button "Delete" on each row, in the destructive colour (tooltip "Delete", aria label "Delete {title}"). It opens the confirmation SP-703. | C | TH-18 | same lines | W |
| SP-702 | A context menu on each row with the same two actions: "Unarchive", "Delete". | C | TH-17, TH-18 | `settings/ArchivedThreadsPanel.tsx:214-238` | W |
| SP-703 | The delete confirmation: `Delete thread "{title}"?`, "This permanently clears conversation history for this thread.", buttons "Cancel" and "Delete". | C | TH-18 | `.repos/t3code/apps/web/src/hooks/useThreadActions.ts:1095-1112` | W |
| SP-704 | In the confirmation, for the last thread of a worktree folder: a checkbox "Delete the worktree too?" with the path of the folder. | S | GC-30 | Cogwork | S |

### Archived threads (the empty state)

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-705 | A section "Archived threads" with one row: an archive icon, "No archived threads", "Archived threads will appear here." To see it: select docs-site. | C | TH-17 | `settings/ArchivedThreadsPanel.tsx:322-348` | S |

## Different from t3code, on purpose

| ID | What | Reason |
|---|---|---|
| SP-710 | The Projects page has no section "Checkouts" and no "Grouping rule". | PJ-15 is Out. |
| SP-711 | The words "this checkout" are "this project" in the import menu and in the row for a Project file that does not parse. "checkouts" is "repositories" in the text of SP-252. | Cogwork has no list of checkouts on this page. |
| SP-712 | "this project's machine" and "this environment's machine" are "this machine". The strip SP-250 has no description (t3code shows the label of the environment). | Cogwork has one machine. |
| SP-713 | The header row of "Repositories" has the title "Project folder". t3code shows the label of the environment. | Cogwork has one machine. |
| SP-714 | Each Repository row has a switch "Ignore" (SP-282). | PM-20, PF-08. t3code has only a field in the file. |
| SP-715 | The "Add folder" dialog refuses a path inside the Project folder (SP-279). | PM-19 |
| SP-716 | The Actions section has one row for each key that the Project file cannot hold (SP-276). | PF-16. t3code ignores the full file for one bad field. |
| SP-717 | The badge "preview · desktop only" is "preview". The help of "Preview URL (optional)" is "Open this URL in your browser when this action runs." The switch "Open preview automatically when this action runs" is not there. | A2: the built-in browser is Later. The URL opens the system browser. |
| SP-718 | The keybinding help does not have the sentence "Shortcuts are environment-wide." | Cogwork has one machine. |
| SP-719 | The Actions row has a reset button but no source mark. | The frame of the prototype has no control for a list value. |
| SP-720 | "Worktree layout" has a second form with a switch for each command (SP-290). | The ticket says "a switch for each one". PF-11 uses the words "turn on". t3code has a badge and a button. |
| SP-721 | The badge "Off" and the policy text of "Worktree layout" are not there. | ST-13 is Out. |
| SP-722 | When the Project file has an icon path and the person chose no icon, the description of "Project icon" is `{path} · .cogwork/settings.jsonc`. | PF-19: the icon of the app is first, then the icon path of the Project file. |
| SP-723 | The search of the icon dialog has the placeholder "Search all icons". t3code: "Search all Lucide icons". The dialog has 17 icons. | Cogwork uses a different icon set. |
| SP-724 | The confirmations (remove a Project, delete a thread, delete an action) are dialogs of the app. t3code uses a system dialog for the first two. | No system dialog in the prototype. The words are the same. |
| SP-725 | The delete confirmation of a thread has the checkbox "Delete the worktree too?" (SP-704). | GC-30 |
| SP-726 | The times on the Archive rows are fixed words. The rows mount all at once. | The prototype has no clock and few rows. |
| SP-727 | The section title on the Archive page has a folder icon. t3code shows the icon of the Project. | The prototype has no Project icons outside the Projects page. |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
|---|---|---|
| Projects › Checkouts › "Grouping rule" and "Remove" of a checkout | Reject | PJ-15 |
| Projects › Actions › "Different actions across checkouts" | Reject | PJ-15 |
| Projects › Worktree layout › badge "Off" and the policy text | Reject | ST-13 |
| Projects › "This connection cannot change this project." and the other texts for a connection with no permission | Reject | Multi-user and remote are out of scope. |
| Projects › Danger › "Remove checkout" and "Remove this project everywhere" | Reject | Remote is out of scope. |
| Projects › "Show all environments" and the message of a scope that is not available | Reject | Remote is out of scope. |
| Projects › empty states "Add a project from the sidebar to configure it here." and "This checkout is no longer available…" | Defer | They need a state with no Project. Not built. |
| Projects › Actions › switch "Open preview automatically when this action runs" | Defer | A2. The built-in browser is Later. |
| Projects › Actions › errors "Script not found.", "Failed to save action.", "Failed to import action.", and the text "Saving…" | Defer | The prototype saves in memory only. |
| Projects › Add folder › "Loading folders…", "${count} more. Keep typing to narrow the list." | Defer | The prototype has a short fixture list. |
| Projects › the reset button of "Name" for a scratch Project | Defer | The prototype has no scratch Project. |
| Projects › each toast ("Failed to rename project", "Failed to add folder", "Could not approve the command", and the others) | Defer | The prototype saves in memory only. |
| Projects › the cleanup override of a Project | — | PF-06. It is on the Worktrees page, in a different catalog file. |
| Archive › "Loading archived threads" with "Checking connected environments." | Defer | The prototype does not load. |
| Archive › "Could not load archived threads" with the error text | Defer | The prototype does not load. |
| Archive › the label of the environment at the start of a row | Reject | Cogwork has one machine. |
| Archive › toasts "Failed to unarchive thread", "Failed to delete thread", "Archived thread action failed" | Defer | The prototype saves in memory only. |

## Open, for the maintainer

| ID | Question | What the prototype does |
|---|---|---|
| SP-Q220 | Worktree layout: a badge with a button "Approve"/"Revoke" (t3code), or a switch for each command (the ticket)? | The two forms, behind a prototype option. The t3code form is first. |
| SP-Q221 | If the switch form wins: what are the words? PF-11 says "turn on", not "approve". | Aria label "Turn on the {kind} command". Section text "…only when turned on here: a command whose text changes is off until you turn it on again." |
| SP-Q222 | Does each command row say what occurs when the command is off (PF-15)? | Only the switch form says it, as a status line. |
| SP-Q223 | The prompt keeps the button "Approve and continue". Does it change to the "turn on" words? | The t3code words. |
| SP-Q224 | What is the label of the ignore switch, and where does its source mark go? | A small label "Ignore" left of the switch. The source mark is next to the name of the Repository. |
| SP-Q225 | Where is a change of the ignore switch stored: for the Project in the app, or for the machine? PM-20 says "for the machine". | The app stores it for the Project. The machine level never has a value, because the section shows only with a Project selected. |
| SP-Q226 | Does the Project folder show as a Repository row, with an ignore switch? | No. The list has only the Repositories inside the folder and the External folders. |
| SP-Q227 | What is the title of the header row of "Repositories"? t3code shows the label of the environment. | "Project folder". |
| SP-Q228 | What are the words of the row for a key that the Project file cannot hold (PF-16)? One row for each key, or one row for all keys? | One row for each key: ".cogwork/settings.jsonc cannot hold `<key>`" / "Cogwork ignores this key. The other keys of the file apply." |
| SP-Q229 | The rows about the Project file are in the section "Actions", as in t3code. They are about the full file. Is this the correct place? | In "Actions", after the list. |
| SP-Q230 | Do the texts use the file name `.cogwork/settings.jsonc` or the words "Project file"? | The file name, where t3code has `t3.json`. |
| SP-Q231 | Does the Actions row show a source mark ("Project" or machine), as the rows of plain settings do? | A reset button only. |
| SP-Q232 | The preview URL of an action: do the badge "preview" and the field stay while the built-in browser is Later (A2)? | They stay. The auto-open switch is gone. |
| SP-Q233 | How does "Project icon" show that the icon comes from the Project file (PF-19)? | The description is `{path} · .cogwork/settings.jsonc`. |
| SP-Q234 | What does "Open" of "Import projects and their threads" open? Cogwork has no `/welcome` page in the prototype. | The button does nothing. |
| SP-Q235 | "Delete the worktree too?" (GC-30): a checkbox in the delete confirmation, or a second prompt? What shows when "Delete confirmation" on the General page is off? | A checkbox in the confirmation. The confirmation always shows. |
| SP-Q236 | What are the words of the refusal of a path inside the Project folder (PM-19)? | "An External folder cannot be inside the Project folder." |
