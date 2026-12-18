# Settings pages catalog: Archive, notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The item rows are in `settings-pages-catalog-archive.md`. `S/` = `.repos/t3code/apps/web/src/components/settings/`. The page has no rejected variant: it has no word of word sets B and C, no problem display of its own, and no setting.

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-AR-25 | The list is the real archived threads of each Project. It changes when a thread is archived in a different place. | A fixture. | `S/ArchivedThreadsPanel.tsx:87-377` |
| SP-AR-26 | A loading state: in the section "Archived threads", a row with a spinner and the title "Loading archived threads". t3code has the description "Checking connected environments.": Cogwork needs different words, because it has one machine. | The prototype does not load. | `S/ArchivedThreadsPanel.tsx:322-348` |
| SP-AR-27 | An error state: a row with the title "Could not load archived threads" and the error text as its description. | The prototype does not load. | same |
| SP-AR-28 | Toasts: "Failed to unarchive thread", "Failed to delete thread", "Archived thread action failed". | The prototype saves in memory and cannot fail. | `S/ArchivedThreadsPanel.tsx` |
| SP-AR-29 | The two times of a row are relative times that the app computes, in the time format of the General page if it applies. | Fixed words. | `S/ArchivedThreadsPanel.tsx:240-317` |
| SP-AR-30 | The rows mount in chunks while the person scrolls, for a Project with many archived threads. | Five rows. | `S/ArchivedThreadsPanel.tsx` |
| SP-AR-31 | The section heading shows the icon of the Project (SP-PR-10) and the current name of the Project, also after a rename. | A folder icon and the first name. | `S/ArchivedThreadsPanel.tsx:349-373` |
| SP-AR-32 | "Unarchive" puts the thread back in the sidebar. "Delete" removes the thread and its history for all time. | No threads behind the list. | `useThreadActions.ts` |
| SP-AR-33 | "Delete the worktree too?": the app knows when a thread is the last thread of a worktree folder, and it deletes the folder when the box is checked (GC-30). The build decides what shows when the folder has changes that are not committed. | The checkbox has no effect, and the mark is a fixture. | GC-30 |
| SP-AR-34 | The order of the rows in a section. t3code: the last archived thread first (by the archive time, or the creation time when a thread has no archive time), then by id. | The fixture order. The code states no rule. | `S/ArchivedThreadsPanel.tsx:182-196` |
| SP-AR-35 | A thread of a Project that is archived or removed: does it show here, and under which heading? | No such fixture. | — |
| SP-AR-48 | While an unarchive or a delete of a thread runs, the two buttons of that row are disabled, and a second click or a second pick in the context menu does nothing. | The prototype changes the list at once. | `S/ArchivedThreadsPanel.tsx:219-247`, `:305` |
| SP-AR-49 | The toasts of SP-AR-28 have the error text as their description, or "An error occurred." when there is none. They need the toast part of SP-FR-215. | No failure in the prototype. | `S/ArchivedThreadsPanel.tsx:201-212` |
| SP-AR-50 | The chunk size of SP-AR-30 in t3code is 50 rows, with an estimated row height of 67 px. | Five rows. | `S/ArchivedThreadsPanel.tsx:50-51` |
| SP-AR-51 | The place of the focus after a row goes (unarchive, or delete from the dialog): the next row, or the page. | The prototype states no rule. | — |
| SP-AR-52 | The title of the dialog for a thread whose title is not known: t3code has "Delete thread "this thread"?". | Each fixture thread has a title. | `useThreadActions.ts:1104-1106` |
| SP-AR-53 | A change of the list from a different place while the page or the dialog is open (a thread archived in the sidebar, a thread deleted by a different window): the list follows, and a dialog for a thread that is gone closes. | A fixture in memory. | — |
| SP-AR-54 | The Project picker on this page with the real Projects (SP-FR-232): a selected Project that is removed while the page is open. | Three fixture Projects. | — |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-AR-36 | The delete confirmation is a dialog of the app. t3code uses a dialog of the system. | The prototype has no dialog of the system, and the dialog holds the checkbox SP-AR-16. The words are the same. |
| SP-AR-37 | The delete confirmation has the checkbox "Delete the worktree too?" with the path. | GC-30 |
| SP-AR-38 | A row does not start with the label of the environment. | Cogwork has one machine. |
| SP-AR-39 | The page has the Project picker with no part for environments. | Cogwork has one machine. |
| SP-AR-55 | A delete from this page always shows the confirmation. In t3code the confirmation shows only while the setting "Delete confirmation" is on. | SP-Q235: the dialog holds the checkbox of GC-30. |
| SP-AR-56 | The section heading has a folder icon. t3code has the icon of the Project. | Not on purpose: the prototype has no Project icon outside the Projects page. The build uses the icon (SP-AR-31). |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| The label of the environment and " · " at the start of the description of a row | Reject | Cogwork has one machine. |
| The description "Checking connected environments." of the loading row | Reject | Remote is out of scope. The loading state itself is SP-AR-26. |
| The name of the group of a Project as the section title, when one Project is on more than one environment | Reject | Cogwork has one machine. The title is the name of the Project. |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q235 | "Delete the worktree too?" (GC-30): a checkbox in the delete confirmation, or a second prompt? What shows when "Delete confirmation" on the General page is off? | A checkbox in the delete confirmation, not checked at first. On this page the confirmation always shows: it does not read the setting "Delete confirmation". |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-AR-40 | In what order are the rows of a section: the last archived thread first? | The fixture order. t3code has the last archived thread first (SP-AR-34). |
| SP-AR-35 | A thread of a Project that is archived or removed: does it show here, and under which heading? | No such fixture. |
