# Decisions, assumptions, and what they replace

Part of the [catalog of the Workflows and the Runs in the main layout](./workflows-runs-layout-prototype-catalog.md). Read "How to read a row" there first.

## Decisions of the maintainer

| ID    | Sys | Decision                                                                                                                                                                                                    | Reason                                                                                                                                                                                                                                                            |
| ----- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WR-D1 | S   | **The layout is variant D, "Combined".** It takes the one list of B and the Workflows mode of A.                                                                                                            | The maintainer, after A, B and C: "I actually quite like the layout of option B of them being in one list", and "we kind of have that idea already in Layout A where if I click 'Workflows' … the workflows take over the main page".                             |
| WR-D2 | S   | **One list in the left sidebar holds the chat threads and the threads of the Runs.** Filters find a Run: Chats, Runs, Needs you. No filter on shows all.                                                    | The maintainer chose B: "them being in one list and you can toggle between chats, runs, and needs you". This applies WE-D5: "the Runs are in the main view, and a person finds them with filters".                                                                |
| WR-D3 | S   | **The filter row is one line.** The Workflow filter is an icon with no text.                                                                                                                                | The maintainer: "this filtering dropdown needs to be all on the same line, we can probably drop the text 'Workflow' and just have an icon".                                                                                                                       |
| WR-D4 | S   | **A narrow sidebar changes the filter chips to one menu.** The menu button names the filter that is on. The row stays one line at each width.                                                               | The maintainer asked for a solution for a narrow sidebar. The agent proposed this; the maintainer accepted it ("this is looking really good").                                                                                                                    |
| WR-D5 | S   | **No chip for "All".** No chip on is All. A click on the chip that is on turns it off.                                                                                                                      | Agent decision for WR-D3: without an "All" chip the row fits the sidebar: 217 px of 228 px at the width that the maintainer set, and about 239 px at the default width of 16rem. The maintainer accepted the result.                                              |
| WR-D6 | A   | **A button at the bottom of the left sidebar opens the Workflows.** The sidebar lists the Workflows, the main view is the editor, and the chat agent is at the right. The same button closes them.          | The maintainer: "I liked how workflows had its own page before … where you would click a button on the bottom left sidebar", "I think it should be a button, I liked placing this button at the bottom of the left sidebar".                                      |
| WR-D7 | A   | **A Run opens its thread in the main view, below the Run banner.** No page, no table and no tab of Runs.                                                                                                    | WE-D5. The maintainer rejected the Runs page of C and the Runs tab of A by the choice of D.                                                                                                                                                                       |
| WR-D8 | A   | **The list shows the thread of each Run that has a thread, when no filter is on.** The rule "the thread of a Run goes into the sidebar when a person sends a message in it or pins it" (CM-A3, LP-45) goes. | The maintainer confirmed it on 2026-12-18: "this should overwrite the old rule. I quite like this experience of being able to see runs in the sidebar much more, it's much more intuitive." This answers LP-Q2, which the Workflow editor prototype opened again. |

## Assumptions

Each item is an inference of the agent from the prototype that the maintainer accepted. The
maintainer accepts or rejects each one.

| ID     | Sys | Assumption                                                                                                                                                                   | What the prototype does                                          |
| ------ | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| WR-A1  | A   | A failed Run waits for the person, as a stopped Run does (NW-05: a Run ended and work is left).                                                                              | "Failed" is in the group "Needs you" and in the "Needs you" list |
| WR-A2  | S   | "Chats" shows no thread of a Run, also when a person sent a message in it.                                                                                                   | Chats = each thread that no Run points at                        |
| WR-A3  | A   | A queued Run is not in the list with no filter on, and not in "Chats". It shows only with "Runs", in the group "Queued", because it has no thread yet (NW-06).               | As stated                                                        |
| WR-A4  | S   | "Needs you" holds the chat threads that wait for an approval or an answer, and the Runs that need the person. Its count adds the two.                                        | Count 6: two chat threads and four Runs                          |
| WR-A5  | A   | The Workflow filter shows only while "Runs" is on.                                                                                                                           | As stated                                                        |
| WR-A6  | S   | The filters stay as the person left them while the Workflows are open. They also stay after a visit to Settings. They go back to "All" when the app starts or reloads.       | They live in memory only                                         |
| WR-A7  | S   | The filter chips change to the menu below 14rem (224 px) of row content, that is a sidebar narrower than about 15rem. With the default sidebar width of 16rem the chips fit. | A container query on the filter row                              |
| WR-A8  | A   | The Workflows button shows no mark when a Run needs the person. The "Needs you" chip has the count. LP-11 goes.                                                              | No dot on the button                                             |
| WR-A9  | S   | In the Workflows mode, the search row (search, Projects, View, new thread) and the filter row are not shown.                                                                 | As stated                                                        |
| WR-A10 | A   | The Project scope of the Projects menu (TH-39) also filters the Runs in "Runs".                                                                                              | As stated. "Needs you" does not follow it: see WR-Q1             |

## Earlier decisions that change

| Decision                                                                                                                                 | Change                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| LP-45, CM-A3, LP-Q2: the thread of a Run is in the sidebar only when a person took part in it.                                           | WR-D8 replaces it. With no filter on, the list has each Run that has a thread.                                                                    |
| LP-11: the Workflows button has a dot in the warning colour when a Run needs the person.                                                 | WR-A8: the dot goes. The Runs are not under the Workflows button. The "Needs you" chip has the count.                                             |
| LP-157, LP-158, LP-159 (the lists "Needs you" and "All runs", and the thread of a Run beside the list). WE-D5 left their new place open. | The filter "Needs you" replaces LP-157. The filter "Runs" with its four groups replaces LP-158. The main view replaces the thread pane of LP-159. |
| LP-58: line 3 of a card shows the branch.                                                                                                | For the thread of a Run, line 3 shows the Workflow and the Work item, with a flash icon (WR-44). A chat thread keeps the branch.                  |
| WE-1: the Workflows page has one top row with "Back" and the title.                                                                      | The Workflows are not a page with "Back". The Workflows button and the link "Threads" at the top of the sidebar close them (WR-71, WR-73).        |
| WE-2: three columns, the list of Workflows (16rem), the editor, the conversation.                                                        | The list of Workflows is in the left sidebar, at the width of the sidebar (WR-75). The editor and the conversation stay.                          |
| CM-06: "a person opens the thread of a Run from the Run".                                                                                | A Run row is the thread of the Run. The row opens it (WR-42).                                                                                     |

No decision of the Workflow model changes.

## Rejected

- **A: tabs at the top of the sidebar** (Threads, Runs, Workflows), with a separate list of Runs.
  Its Workflows mode stays in D, behind the footer button.
- **B: a section "Workflows" at the bottom of the sidebar,** which folds. D keeps the list of B.
- **C: entries "Needs you", "Runs" and "Workflows" above the thread list, a table of Runs in the main
  view, and "Runs /" at the start of the breadcrumb of a Run.**
- **A chip "All".**
- **The word "Workflow" on the filter button.**
- **A filter row of two lines,** where the chips wrap.
- **A strip of the Run above its thread** with the status, the Workflow, the Trigger, the item and
  "Stop Run". The Run banner of the layout prototype (LP-277) already shows these facts. The
  prototype removed the strip before the maintainer saw it.

## What the answer is, for each question of the ticket

- **What does the left sidebar list?** One list of the chat threads and the threads of the Runs
  (WR-D2, WR-D8). In the Workflows mode, the Workflows (WR-D6).
- **Where is the Workflow editor?** In the main view, in the Workflows mode, with the chat agent at
  the right (WR-D6, WE-D3).
- **How does a Run show in the main view?** As its thread, below the Run banner (WR-D7, WR-60 to
  WR-64). A queued Run shows a notice (WR-65).
- **Which filters find a Run?** Chats, Runs, Needs you; the Workflow filter while "Runs" is on; the
  Project scope; the groups of "Runs" (WR-10 to WR-38).
- **"Needs you" (LP-157):** a filter of the list (WR-35).
- **"All runs" and its groups (LP-158):** the filter "Runs" (WR-33, WR-34).
- **The thread of a Run beside the list (LP-159):** the main view (WR-60).
- **When the thread of a Run goes into the sidebar (LP-Q2, CM-A3):** always, when it has a thread
  (WR-D8).
