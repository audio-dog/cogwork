# Prototype states with no picture

This list gives the states of the four UI prototypes that a catalog names and that have no picture. A state is one arrangement of the window of a prototype: a page, an open menu, a dialog, an error banner. A catalog is the list of the things that a person can see in one prototype. Each catalog row has an ID, such as `LP-11`. A prototype Scenario opens each state of a prototype and saves a picture of it. See "The states of a UI prototype" in [packages/scenarios/AGENTS.md](../../packages/scenarios/AGENTS.md#the-states-of-a-ui-prototype). 1,019 states have a picture. The states of this list have none.

Two readers use the list:

- A build ticket for a screen. The list shows which catalog rows have no picture to compare with.
- The picture compare of [DC-15](https://github.com/audio-dog/cogwork/issues/1714#issuecomment-7851319138). The reviewer of a built screen compares its picture with the picture of the prototype in the same state. For a state of this list, the reviewer has only the catalog row.

The list describes the prototypes on 2026-12-18. [Rework deletion list: the UI prototypes, part 1](./rework-deletion-list-prototypes-1.md) gives the files of the prototypes and the rule for their deletion.

The list has only what a person can see. A catalog row that is a rule of behaviour, a build note or a decision has no state of its own, and it is not in the list.

## How to read a table

Each table has three columns:

- Rows: the IDs of the catalog rows. "(part)" after an ID means that a different part of that row has a picture.
- State with no picture: what a person would see.
- Reason: one of the kinds below, then the detail.

One row of a table can hold more than one state.

The kinds of reason:

- No data: the prototype has no scripted data for the state. The scripted data is the fixed data that a prototype shows: its threads, its Runs, its Settings files.
- Motion: a still picture cannot show it.
- Not in the merged prototype: the prototype on `main` does not have it. A later prototype replaced it, the layout that the maintainer chose does not have it, or the prototype did not make it.
- Short time: it shows for less than about 2 seconds.
- Built app: the built app blocks it. An example is an image from a `blob:` address.
- Not product: it is the prototype bar, which is not part of the design. The prototype bar is the row of controls that puts a prototype in a state. The built app hides it.
- Other: a cause that is not one of the kinds above. The detail gives the cause.

## The files

| File                                                                                                                                                     | Prototype                                                                                                 | Tables                                                                                                                       | Rows |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---- |
| [prototype-states-with-no-picture-chat-home.md](./prototype-states-with-no-picture-chat-home.md)                                                         | The chat home layout ([#1535](https://github.com/audio-dog/cogwork/issues/1535))                          | The shell and the thread list (8); the open thread (27)                                                                      | 35   |
| [prototype-states-with-no-picture-workflow-editor.md](./prototype-states-with-no-picture-workflow-editor.md)                                             | The Workflow editor ([#1536](https://github.com/audio-dog/cogwork/issues/1536))                           | One table                                                                                                                    | 4    |
| [prototype-states-with-no-picture-workflows-runs.md](./prototype-states-with-no-picture-workflows-runs.md)                                               | The Workflows and the Runs in the main layout ([#1755](https://github.com/audio-dog/cogwork/issues/1755)) | One table                                                                                                                    | 6    |
| [prototype-states-with-no-picture-settings-frame-appearance-keybindings.md](./prototype-states-with-no-picture-settings-frame-appearance-keybindings.md) | The Settings pages ([#1739](https://github.com/audio-dog/cogwork/issues/1739)), part 1                    | The frame, General, Chat, Diffs & pull requests, About (9); Appearance and the model picker (10); Keybindings and Tools (13) | 32   |
| [prototype-states-with-no-picture-settings-harnesses-projects-threads.md](./prototype-states-with-no-picture-settings-harnesses-projects-threads.md)     | The Settings pages, part 2                                                                                | Harnesses and Worktrees (9); Projects and Archive (7); Threads and Source control & issues (9)                               | 25   |

## Facts about the prototypes that the reports found

The agents that wrote the prototype Scenarios for [#1771](https://github.com/audio-dog/cogwork/issues/1771) each wrote a report. These facts are from the reports. They are not states, and a build ticket must know them. The name of the report is in parentheses after each fact.

### The chat home layout

- `@cogwork/ui` has no `info`, `warning-foreground` or `success-foreground` colour. `packages/ui/src/styles/globals.css` defines only `--color-warning` and `--color-success`. Thus the status words "Working", "Approval", "Input", "Done" and "Stopped", and the alarm of a snoozed row, have the text colour. They do not have the token colour of LP-59 to LP-65 and LP-52. The `info` dot of a closed folder (LP-41) does not paint. "Failed" and "Waiting" have their colour. The pictures show the prototype as it is built, and the catalog rows say more. (chat-home)
- The catalog index says that part 2 replaces LP-121 to LP-146. The home screen of the build still has the first-pass composer, so the home states name LP-121 to LP-125 and LP-127. (chat-home)
- The built app blocks an image from a `blob:` address. Its content security policy is `img-src 'self' data:`. The block gives a console error, and a prototype Scenario fails on a console error. Thus the image tile of an attachment and a pasted image (LP-286) have no picture. (chat-thread)

### The Workflow editor

- The catalog has gaps. (workflow-editor)
  - It has no row for the section "Document" of the import review page. The state `workflow-editor-import-review-document-open` names WE-110.
  - It names the narrow window only under "What did not run". The state `workflow-editor-narrow-window` (1100×760) names WE-2.
  - Its section 14 has no row for the empty chat thread, before turn 1. The state `workflow-editor-chat-thread` names WE-G4.
  - It has no row for the pane "No Workflow", and the Scenarios of the Workflow editor have no state for it. The pane needs a delete of all ten Workflows. The state `workflows-runs-workflows-mode-no-workflow` (WR-76) does that delete with "More actions" > "Delete", which has no confirm step. (workflow-editor, workflows-runs)
  - It has no row for the completion of values in the text view, and no state shows it. The catalog says: "no person and no check used it".
  - It has no row for the inner states of the shared model picker (rail, search, Favorites). They are rows of the chat home layout (LP-280).
- "Show" of the stop banner marks the control for 2.4 s (WE-19). The picture `workflow-editor-stop-banner-shows-control` is taken in that time. (workflow-editor)
- The instructions field has a spelling check. Its red mark below "gh" came in one run and not in the other. (bar-states)

### The Workflows and the Runs in the main layout

- An archived thread stays in "Needs you" and in its count. Only "Delete" in the context menu takes it out. (workflows-runs)
- The status colours do not show (WR-G5): only "Failed" is red. (workflows-runs)
- With a sidebar of 13rem, the header cuts the "Forward" button and the Project mark of the breadcrumb, and the list heading cuts "Import" (WR-G11). (workflows-runs)
- The details card of a queued Run has nothing (WR-66). The picture shows only the pressed button. (workflows-runs)

### The Settings pages

- Below 768 px the Settings sidebar is not on the screen. SP-D14 says that the sidebar is always open. (settings-threads; settings-harnesses saw it at 600 px, and settings-keybindings says "below about 620 px")
- The prototype shows the date as "Sign-in expires on Dec 22". SP-HA-31 says "22 Dec". The code wins by the catalog rule. The build ticket must pick one. (settings-harnesses)
- SP-GE-27 says that the bad value `military` is the start state of the fixture. In the build it is not: only `problems=machine-entries` gives it. (settings-frame, bar-states)
- SP-AR-46 says "To see it: select cogwork". In the build, cogwork has no problem on the Archive page. The banner shows with billing-api. (settings-projects)
- The "Project file" text after a row title (SP-D19) has no row in a part of the catalog. `settings-frame-project-with-project-file` and three Worktrees states show it. (settings-frame, settings-harnesses)
- Two things that only the prototype has have a picture, because the catalog has rows for them: `settings-keybindings-file-fold-open` (SP-KB-116, SP-KB-117) and `settings-keybindings-file-opened-status` (SP-KB-14). The build must not make them (SP-KB-320). (settings-keybindings)
- The Keybindings page is about 7,100 px high. `settings-keybindings-all-groups` uses a viewport of 1440×7200 to show the 85 rows in one picture. The built screen must use the same size. (settings-keybindings)
- In the list of accounts on Harnesses, the status text of a row is above the row button. A click on the centre of the row can land on text that does not select. The report has this from the code and did not run it. It is a possible defect of the prototype for the build to avoid. (settings-harnesses)
- Escape closes Settings also while an alert dialog is open. `openPopups` in `settings-prototype-shell.tsx` has `dialog`, `menu` and `listbox`, and not `alertdialog`. (settings-projects)
- The pictures give answers to catalog questions. (settings-appearance)
  - SP-MP-47: a pick in the effort menu does not close the menu. The form menu of a chip (SP-AP-110) stays open after a pick too.
  - SP-AP-168: on a theme card only one tooltip shows. A hover on a circle or on "Duplicate" shows the tooltip of that control, and not "Use for both light and dark".
  - SP-AP-174: after a keyboard move to a different lane, the chip has no focus ring.
- The pictures are from macOS. `{mod}` on Chat is "⌘" there and "Ctrl" on other systems (settings-frame). The Typography pictures use the fonts of the machine: "Inter" was not installed, so `settings-appearance-typography-prompt-font-picker` shows the fallback font (settings-appearance).

## Counts

Rows with no picture: the chat home layout 35, the Workflow editor 4, the Workflows and the Runs in the main layout 6, the Settings pages 57. Total: 102 rows. A row can hold more than one state, so the count of states is larger.
