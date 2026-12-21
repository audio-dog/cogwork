# The left sidebar: the lists, the rows, and the status of a Run

Part of the [catalog of the Workflows and the Runs in the main layout](./workflows-runs-layout-prototype-catalog.md). Read "How to read a row" there first. The structure of the sidebar and the filter row are in [the left sidebar](./workflows-runs-layout-prototype-catalog-sidebar.md).

The item rows say what the prototype does. An answer of
[the questions and the gaps](./workflows-runs-layout-prototype-catalog-open.md) wins. The rows that
an answer changes:

- WR-28: WR-Q16 (the motion of a row).
- WR-33: WR-Q2 (the group "Working"), WR-A1 (a Park), WR-Q5 (the View button is disabled).
- WR-35, WR-39: WR-A1 (a Park), WR-Q2 (the words), WR-Q7 (the order).
- WR-37: WR-G3 and WR-G12 (the empty text).
- WR-40: WR-Q2 (the words), WR-Q18 (the time of a Run that works), WR-A3 (the reason of a wait).
- WR-41: WR-Q14 (the weight of the title).
- WR-43, WR-47: WR-Q6 (the menu, the controls, the hover card and the drag; Settle and a Park).
- WR-46: WR-Q2 ("Plan" and "Not done").
- WR-48: WR-Q17 (the flash icon).
- WR-50 to WR-56: section 8.

## 4. What the list shows for each filter

| ID    | Item                                                                                                                                                                                                                                                                                                                 | Sys | Serves               | Source                                | State |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | -------------------- | ------------------------------------- | ----- |
| WR-28 | A change of filter has no motion. The rows of Runs and Needs you do not take the fade of LP-105 and LP-106 when a row comes into the list or goes out of it (WR-Q16).                                                                                                                                                | S   | —                    | `runs-list.tsx`, `runs-variant-d.tsx` | W     |
| WR-29 | With Runs on, the group "Needs you" counts only the Runs (4 in the mock data). The chip "Needs you" counts the Runs and the chat threads (6). The two numbers are on the screen together (WR-Q15).                                                                                                                   | S   | WR-A4                | `runs-list.tsx`, `runs-variant-d.tsx` | W     |
| WR-30 | **All** (no chip on): the thread list of the layout prototype, with its views (Status, Project, Worktree), its shelves, its rows, its menus and its empty text (LP-31 to LP-58). It holds each chat thread and the thread of each Run that has a thread. A queued Run is not in it.                                  | S   | WR-D2, WR-D8, WR-A3  | `runs-variant-b.tsx`, `sidebar.tsx`   | W     |
| WR-31 | In All, the thread of a Run follows the rules of the list as a chat thread does. In the Status view a Run that works is in the Working shelf (LP-33), a Run that needs the person is a card in the open list, and a Run that ended is a card or in Settled.                                                          | S   | LP-33, WR-D8         | Inherited: `sidebar-views.ts`         | W     |
| WR-32 | **Chats:** the same list with only the threads that no Run points at.                                                                                                                                                                                                                                                | C   | WR-A2                | `runs-variant-b.tsx`                  | W     |
| WR-33 | **Runs:** a list in four groups, in this order: "Needs you", "Running", "Queued", "Finished". A group is "needs approval", "needs input", "stopped" and "failed"; "running"; "queued"; "completed" (WR-50). It has the queued Runs. It has no shelves, and the View menu does not change it (WR-Q5).                 | A   | LP-158, WR-A1        | `runs-list.tsx`, `runs-data.ts`       | W     |
| WR-34 | A group label: 32 px high, 8 px from the sides, 12 px medium text in the sidebar text colour at 70 %, the count at the right in normal weight. Each group has 4 px above and below. The label is not a heading in the prototype; the build makes it a heading that names its list. A group with no Run is not shown. | A   | LP-158               | `runs-list.tsx`                       | W     |
| WR-35 | **Needs you:** one flat list, with no groups, of the chat threads that wait for an approval or an answer and the Runs in the group "Needs you". Its rows are those of WR-40. The second line of a chat thread says "Chat".                                                                                           | S   | LP-157, NW-08, WR-A4 | `runs-variant-b.tsx`                  | W     |
| WR-36 | The Project scope of the Projects menu (TH-39) filters All, Chats and Runs. It does not filter Needs you (WR-Q1).                                                                                                                                                                                                    | S   | TH-39, WR-A10        | `runs-data.ts`                        | W     |
| WR-37 | With no thread, All and Chats show the empty text of LP-44. With no Run, Runs and Needs you show nothing (WR-G3).                                                                                                                                                                                                    | S   | LP-44                | `sidebar.tsx`                         | W     |
| WR-38 | The open thread stays marked in each filter that has it (LP-55, WR-41).                                                                                                                                                                                                                                              | S   | LP-55                | `runs-list.tsx`, `sidebar-rows.tsx`   | W     |
| WR-39 | In Needs you, a chat thread shows "Needs approval" or "Needs input" (WR-52, WR-53), not the card words. Only a chat thread that waits for an approval or an answer is in Needs you: a chat thread that failed, or that waits for background work, is not. A failed Run is (WR-A1).                                   | S   | WR-A4                | `runs-data.ts`, `runs-list.tsx`       | W     |

## 5. The row of a Run (in Runs and in Needs you)

| ID    | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Sys | Serves       | Source          | State |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------ | --------------- | ----- |
| WR-40 | Two lines. Line 1: the title (14 px, cut with "…"; medium weight when it is unread), then, 8 px after it, the status: a 16 px icon and the word of WR-50 to WR-56 in 12 px medium, both in the colour of the status. Line 2 (12 px muted, 6 px gaps): the Project mark (16 px, 8 px bold letters; none when the thread has no Project), "{Workflow} · {item}", then the time at the right in numbers of one width. A queued Run has no time. The row has 6 px of padding above and below, 2 px between its lines, rounded corners, and 2 px between rows. | A   | LP-158       | `runs-list.tsx` | W     |
| WR-41 | The row of the open thread has the page background and a 1 px line of the sidebar border inside, as LP-55. Its text is medium weight also when it is read, which the card of LP-55 does not do (WR-Q14). A different row has the hover fill on hover.                                                                                                                                                                                                                                                                                                     | S   | LP-55        | `runs-list.tsx` | W     |
| WR-42 | A click opens the thread of the Run in the main view (WR-60), or the notice of a queued Run (WR-65). The filter does not change.                                                                                                                                                                                                                                                                                                                                                                                                                          | A   | WR-D7, CM-06 | `runs-list.tsx` | W     |
| WR-43 | The row has no hover card, no context menu, no row controls (pin, snooze, settle, archive) and no drag to the composer. The card of the same thread in All has them (WR-Q6). A cut title has no tooltip, so the full title shows only in the main view.                                                                                                                                                                                                                                                                                                   | A   | —            | `runs-list.tsx` | W     |

## 6. The card of a Run thread in All

| ID    | Item                                                                                                                                                                                                                                                   | Sys | Serves | Source                        | State |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- | ------ | ----------------------------- | ----- |
| WR-44 | Line 3 of the card of a Run thread (and the second line of a two-line row) shows a flash icon and "{Workflow} · {item}", in place of the branch icon and the branch. The Harness mark stays at the right. A chat thread keeps the branch (LP-58).      | A   | WR-D8  | `sidebar-rows.tsx`            | W     |
| WR-45 | The hover card of a Run thread has the line "{Workflow} · {item}" with a flash icon, after the Project line (inherited).                                                                                                                               | A   | CM-06  | Inherited: `sidebar-rows.tsx` | W     |
| WR-46 | The status at the end of line 1 uses the words of the thread list (LP-59 and after): "Stopped" (from the state of the Run, first), "Working {time}", "Waiting {time}", "Approval", "Input", "Failed", "Done". They are not the words of WR-50 (WR-Q2). | S   | TH-23  | Inherited: `sidebar-rows.tsx` | W     |
| WR-47 | The context menu, the row controls and the drag of a card work on a Run thread as on a chat thread (inherited). The effect of "Settle", "Snooze" and "Archive" on a Run is not decided (WR-Q6).                                                        | S   | TH-11  | Inherited: `thread-menu.tsx`  | W     |
| WR-48 | The one-line row of a folder (the Project and Worktree views with "Two-line rows" off) and the slim row (Snoozed, Settled) show nothing that marks the thread of a Run, except the status "Stopped" (WR-Q17).                                          | A   | —      | `sidebar-rows.tsx`            | W     |

## 7. The status of a Run (in Runs and in Needs you)

The first rule that matches gives the status. The colour is a token of `@cogwork/ui`.

| ID    | Order | Status         | When                             | Group     | Icon (Remix)           | Colour      |
| ----- | ----- | -------------- | -------------------------------- | --------- | ---------------------- | ----------- |
| WR-50 | 1     | Stopped        | A person stopped the Run (CM-03) | Needs you | `RiStopCircleLine`     | warning     |
| WR-51 | 2     | Failed         | The Run failed (CM-04, NW-05)    | Needs you | `RiErrorWarningLine`   | destructive |
| WR-52 | 3     | Needs approval | The agent waits for an approval  | Needs you | `RiShieldKeyholeLine`  | warning     |
| WR-53 | 4     | Needs input    | The agent waits for an answer    | Needs you | `RiQuestionLine`       | info        |
| WR-54 | 5     | Queued         | The Run waits for a slot         | Queued    | `RiTimeLine`           | muted       |
| WR-55 | 6     | Finished       | The Run completed                | Finished  | `RiCheckboxCircleLine` | success     |
| WR-56 | 7     | Running        | Each other case                  | Running   | `RiLoader2Line`        | info        |

Source: `runs-data.ts`. Sys: A. State: W.

This table is the prototype. The build makes the table of section 8.

## 8. The status of a Run, as the build makes it

From the answers of [the questions and the gaps](./workflows-runs-layout-prototype-catalog-open.md):
WR-Q2, WR-Q18, WR-A1, WR-A3 and WR-G1. The first rule that matches gives the status. The daemon
calculates it with one function, from the latest Run that points at the thread (WR-G1). Each list row
(the card, the row in Runs, the row in Needs you) shows the short word. The Run banner shows the long
word. Each icon is still (WR-Q18).

| Order | When                                                                | Group in Runs                               | Each list row                               | Banner         | Icon (Remix)           | Colour      |
| ----- | ------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------- | -------------- | ---------------------- | ----------- |
| 1     | A person stopped the Run: it ended as cancelled (CM-03, WM-41)      | Needs you while it is a Park, then Finished | Stopped                                     | Stopped        | `RiStopCircleLine`     | warning     |
| 2     | The Run ended as failed (WM-41)                                     | Needs you while it is a Park, then Finished | Failed                                      | Failed         | `RiErrorWarningLine`   | destructive |
| 3     | The Run ended as not done: the agent gave a failed result (WM-41)   | Needs you while it is a Park, then Finished | Not done                                    | Not done       | `RiCloseCircleLine`    | warning     |
| 4     | The agent waits for an approval                                     | Needs you                                   | Approval                                    | Needs approval | `RiShieldKeyholeLine`  | warning     |
| 5     | The agent waits for an answer                                       | Needs you                                   | Input                                       | Needs input    | `RiQuestionLine`       | info        |
| 6     | A plan waits for the person (WM-06)                                 | Needs you                                   | Plan                                        | Plan ready     | `RiFileListLine`       | warning     |
| 7     | The Work item waits in the queue for the Workflow (WM-55)           | Queued                                      | Queued, with the reason of the wait (NW-22) | No banner      | `RiTimeLine`           | muted       |
| 8     | The Run ended as done (WM-41)                                       | Finished                                    | Done                                        | Done           | `RiCheckboxCircleLine` | success     |
| 9     | Each other case: the Run is active and does not wait for the person | Working                                     | Working, with the time                      | Working        | `RiLoader2Line`        | info        |

- **A Park** (WM-46) is a Run that ended as not done, failed or cancelled, while the item still
  matches, no new input arrived, and the person did not dismiss it. Only a Park, of the Runs that
  ended, is in "Needs you" (WR-A1). Settle, or Archive, of its thread is the dismiss (WR-Q6).
- **The groups of Runs** are "Needs you", "Working", "Queued" and "Finished", in this order.
- **The card of a Run thread in All** uses the same short words. It shows "Done" only while the
  person did not read the thread; then the thread settles (WR-Q12).
- **A Run whose turn ended while background work continues** shows "Waiting" with the time, as the
  card does (LP-60). It is in the group "Working". This is an inference of the agent [I].
- **The icons and the colours of rows 3 and 6** are an agent decision. The prototype has no such
  state.
