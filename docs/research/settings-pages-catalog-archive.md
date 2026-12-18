# Settings pages catalog: Archive

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

How to read the tables:

- To **archive** a thread is to take it out of the sidebar and keep its history. This page lists the archived threads. A person can put one back (unarchive) or delete it. The page has no setting.
- **Source.** `S/` = `.repos/t3code/apps/web/src/components/settings/`. The prototype file is in parentheses: `archive` = `settings-prototype-page-archive.tsx`, `archive-data` = `settings-prototype-page-archive-data.ts`, in `apps/desktop/src/renderer/src/components/`.
- **State.** W = works in the prototype (in memory). S = shown only.
- The page has no "Prototype option" control.
- Files of this part: this file (the item rows, SP-AR-1 to SP-AR-24 and SP-AR-41 to SP-AR-47) and `settings-pages-catalog-archive-notes.md` (the build must also make, different from t3code, left out, accepted, still open: SP-AR-25 to SP-AR-40 and SP-AR-48 to SP-AR-56). An independent audit added SP-AR-41 to SP-AR-56 on 2026-12-18.

## Archive

The page is the last page of the settings sidebar (SP-FR-33), in the last group (its heading "More" is hidden, SP-FR-20). The heading of the page is "Archive" (SP-FR-64). Below it is the sentence "Applying settings for" (SP-FR-67, SP-FR-68; the words of set A, SP-D15) with the Project picker (SP-FR-70 to SP-FR-75). The sections use the box of rows SP-FR-77 and the row SP-FR-84, SP-FR-85, SP-FR-89, SP-FR-92 and SP-FR-93. The tooltips have the timing of SP-FR-15.

### One section for each Project

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-AR-1 | The grouping of the page | none | One section for each Project that has one archived thread or more, in the order of the Project list. A Project with no archived thread has no section. | not a setting: thread records | TH-17 | `S/ArchivedThreadsPanel.tsx:349-373` (archive) | W |
| SP-AR-2 | The effect of the Project picker | none | "All projects" (SP-FR-72): the sections of all Projects. One Project: only the section of that Project. If it has no archived thread, the empty state shows (SP-AR-22). | not a setting | TH-17 | same (archive) | W |
| SP-AR-3 | Section heading | A folder icon (size 4, muted) and the name of the Project | A heading of level 2, base size, semibold, at least 28 px high: the style of SP-FR-76. No description and no header action. The icon is hidden from a screen reader. | not a setting | TH-17 | same (archive) | W; S for the icon: t3code shows the icon of the Project. |
| SP-AR-4 | One row for each archived thread | Title: the title of the thread | The rows of a section are in one bordered group, with a line between them. The row is not a link: a click on it does nothing. | not a setting: a thread record | TH-17 | `S/ArchivedThreadsPanel.tsx:240-317` (archive) | W; S for the list: five fixture threads. |
| SP-AR-5 | Description of a thread row | "Archived {time} · Created {time}", for example "Archived 2 hours ago · Created 3 days ago" | The two times are relative to now. In the prototype they are fixed words. | not a setting | TH-17 | same (archive-data) | S: the build computes the times. |
| SP-AR-6 | The two buttons of a row | none | At the right of the row, with a gap of 2: "Unarchive" first, then "Delete". Always visible. | not a setting | TH-17, TH-18 | `S/ArchivedThreadsPanel.tsx:32-47` (archive) | W |
| SP-AR-7 | Button "Unarchive" | Tooltip: "Unarchive". Aria label: "Unarchive {thread title}". | A small outline icon button with an "out of the archive box" icon (size 3.5). The tooltip shows above it. A click unarchives the thread at once, with no confirmation and no undo. | the thread record | TH-17 | same | W |
| SP-AR-8 | What "Unarchive" does on the page | none | The row goes from the list. When it was the last row of a section, the section goes. When no section is left, the empty state shows. | the thread record | TH-17 | same | W; S for the effect: the build puts the thread back in the sidebar. |
| SP-AR-9 | Button "Delete" | Tooltip: "Delete". Aria label: "Delete {thread title}". | A small outline icon button with a trash icon. The border and the icon have the destructive colour, with a light destructive background on hover. A click opens the delete dialog (SP-AR-13). It deletes nothing by itself. | not a setting | TH-18 | same | W |
| SP-AR-10 | Context menu of a thread row | none | A right-click on the row opens a menu with two items in one group. | not a setting | TH-17, TH-18 | `S/ArchivedThreadsPanel.tsx:214-238` (archive) | W |
| SP-AR-11 | Context menu item "Unarchive" | "Unarchive" | The same action as SP-AR-7. | the thread record | TH-17 | same | W |
| SP-AR-12 | Context menu item "Delete" | "Delete" | In the destructive style. The same action as SP-AR-9: it opens the delete dialog. | not a setting | TH-18 | same | W |

### The delete dialog

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-AR-13 | The dialog | none | An alert dialog of the app. It always shows before a delete from this page. | not a setting | TH-18 | `.repos/t3code/apps/web/src/hooks/useThreadActions.ts:1095-1112` (archive) | W |
| SP-AR-14 | Title | "Delete thread "{thread title}"?" | — | not a setting | TH-18 | same | W |
| SP-AR-15 | Description | "This permanently clears conversation history for this thread." | — | not a setting | TH-18 | same | W |
| SP-AR-16 | Checkbox "Delete the worktree too?" | "Delete the worktree too?" | It shows only when the thread is the last thread of a worktree folder. Not checked when the dialog opens. A click on the text changes it. It is below the description, aligned to the start. | not a setting: a choice for this delete | GC-30 | Cogwork (archive) | S: in the prototype the choice has no effect. The build deletes the worktree folder when it is checked. |
| SP-AR-17 | Path below the checkbox text | The path of the worktree folder, for example "worktrees/cogwork/control-store-drizzle" | A code font, very small, muted, one line, truncated. | not a setting | GC-30 | Cogwork (archive) | W |
| SP-AR-18 | Button "Cancel" | "Cancel" | It closes the dialog and deletes nothing. Escape does the same. | not a setting | TH-18 | t3code (archive) | W |
| SP-AR-19 | Button "Delete" | "Delete" | Destructive. It deletes the thread and closes the dialog. The row goes from the list, as in SP-AR-8. | the thread record | TH-18 | t3code (archive) | W; S for the effect: the build deletes the history of the thread. |
| SP-AR-20 | The dialog for a thread that is not the last of a worktree folder | none | The dialog has no checkbox: only the title, the description and the two buttons. | not a setting | GC-30 | Cogwork (archive) | W |

### More facts of the list and the dialog (added by the audit)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-AR-41 | Layout of a thread row | none | The row has a title, a description and a control. It has no reset button, no status line and no problem mark. The title is not truncated: a long title wraps. In a row of 512 px or more the buttons are at the right, in the middle of the row height (SP-FR-92). In a narrower row the buttons go below the text, at the start (SP-FR-93). The row has square corners; the box around the rows has the round corners. | not a setting | TH-17 | `S/ArchivedThreadsPanel.tsx:240-317` (archive, layout: `SettingsRow`) | W |
| SP-AR-42 | Keyboard on a thread row | none | The Tab key goes to "Unarchive", then to "Delete", row by row. Enter or Space on a button does its action. The row itself is not in the tab order. The tooltip of a button shows on hover and on keyboard focus. | not a setting | TH-17, TH-18 | Cogwork (archive) | W (read in code, not run) |
| SP-AR-43 | Area of the context menu | none | The full row opens the menu, also a right-click on one of the two buttons. The menu closes on a pick, on Escape and on a click outside. The menu has no keyboard way to open it apart from the context-menu key of the system. | not a setting | TH-17, TH-18 | `S/ArchivedThreadsPanel.tsx:214-238` (archive) | W (read in code, not run) |
| SP-AR-44 | Life of the delete dialog | none | One dialog at a time, for the thread whose "Delete" was used. The row stays in the list while the dialog is open. "Cancel" or Escape changes nothing. The checkbox is not checked each time the dialog opens: the choice is not kept from the last delete. The dialog is an alert dialog, so a click outside does not close it (the behaviour of the `AlertDialog` of `@cogwork/ui`, not run). | not a setting | TH-18, GC-30 | Cogwork (archive: `DeleteThreadDialog`) | W |
| SP-AR-45 | Layout of the delete dialog | none | Header: the title, the description, then the checkbox line when it applies (8 px above it). The checkbox is at the start of its line, and the text and the path are one label, so a click on the path also changes the checkbox. Footer: "Cancel", then "Delete". | not a setting | TH-18, GC-30 | Cogwork (archive) | W |
| SP-AR-46 | Problem banner on the page | Title: "1 problem" or "&lt;n&gt; problems" | The page has no setting, but the banner of problem display A (SP-FR-144, SP-FR-145, SP-D16) shows above the first section while the selected level has a problem in a Settings file. To see it: select cogwork. | not a setting | SET-08 | Cogwork (layout: `SettingsPageContainer`) | W |
| SP-AR-47 | No row state for "in work" | none | The two buttons are never disabled in the prototype, and a row shows no spinner. | not a setting | TH-17, TH-18 | Cogwork (archive) | S: see SP-AR-48. |

### Archived threads (the empty state)

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-AR-21 | Section heading of the empty state | "Archived threads" | It has no icon. It shows only in the empty state. | not a setting | TH-17 | `S/ArchivedThreadsPanel.tsx:322-348` (archive) | W |
| SP-AR-22 | Row of the empty state | Title: an archive icon (size 3.5, muted) and "No archived threads". Description: "Archived threads will appear here." | It shows when the selection has no archived thread: no Project has one, or the selected Project has none, or the person removed the last row. The row has no control. To see it: select docs-site. | not a setting | TH-17 | same (archive) | W |
| SP-AR-23 | Search target of the page | "Archived threads" | The settings search finds the page with the words: archive, archived, threads, unarchive, delete, restore. The jump goes to the first section that shows, or to the empty state: only that section has the target id "archived-threads". The jump is SP-FR-58 to SP-FR-61: the section scrolls into view, gets the focus (it can take the focus only from code) and pulses. The result line of the search is "Archive › Archived threads" (SP-FR-46). | not a setting | TH-17 | `S/settingsSearch.ts` (archive-data) | W |
| SP-AR-24 | The threads of the prototype (a fixture) | cogwork: "Move the Control store schema to drizzle-kit" (last thread of a worktree folder), "Fix the flaky Scenario for the Review tab", "Why does the daemon restart on wake?". billing-api: "Add idempotency keys to the invoice endpoint" (last thread of a worktree folder), "Upgrade the Postgres driver". docs-site: none. | The times, in the order of the threads: "Archived 2 hours ago · Created 3 days ago"; "Archived yesterday · Created 5 days ago"; "Archived 4 days ago · Created 2 weeks ago"; "Archived 3 days ago · Created last week"; "Archived last month · Created 2 months ago". The two paths: "worktrees/cogwork/control-store-drizzle", "worktrees/billing-api/idempotency-keys". The list stays changed while the app is open, also after a change of page or of the Project selection. A reload gives the five threads again. | not a setting: fixture | TH-17 | Cogwork (archive-data) | S |
