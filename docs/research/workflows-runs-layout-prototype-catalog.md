# Catalog of the prototype: the Workflows and the Runs in the main layout

Date: 2026-12-18. For [Prototype: the Workflows and the Runs in the main layout](https://github.com/audio-dog/cogwork/issues/1755),
part of the map [#1510](https://github.com/audio-dog/cogwork/issues/1510).

**Question:** Where are the Workflows and the Runs in the main layout of the app? What does the left
sidebar list, where is the Workflow editor, how does a Run show in the main view, and which filters
find a Run?

**Answer:** the maintainer chose variant D, "Combined", from four. The left sidebar has one list of
the chat threads and the threads of the Runs. One row of filters above the list finds them: Chats,
Runs, Needs you. No filter on is "All". A narrow sidebar changes the filters to one menu. A Run opens
its thread in the main view, below the Run banner. A button at the bottom of the sidebar opens the
Workflows: the sidebar lists the Workflows, the main view is the Workflow editor, and the
conversation with the chat agent is at the right. The same button closes them.

Terms:

- **Main layout:** the chat shell of the app. The left sidebar, the main view, and a column or panel
  at the right.
- **Run:** the record of the unattended work that one start of a Workflow makes (ADR 0055). It
  points at one or more threads. In the prototype, a Run has exactly one thread.
- **Filter row:** the row of filter controls between the search row and the list.
- **Workflows mode:** the state of the window while the Workflows button is on.

The prototype is the primary source: branch `prototype/1755-workflows-runs-layout`, files
`apps/desktop/src/renderer/src/components/layout-prototype-runs-*` and
`layout-prototype-frame.tsx`. In the dev app, the link "Chat home (prototype)" in the nav opens it,
and the prototype bar at the bottom selects the variant. This branch is not for merge. It starts
from the branch of the [Workflow editor prototype](./workflow-editor-prototype-catalog.md), which
starts from the branch of the [layout prototype](./chat-home-layout-prototype-catalog.md).

## How to read a row

- **ID:** `WR-n`. A build ticket cites it together with the decision IDs: `Serves: WE-D5, WR-12`.
- **Sys:** A is the AFK system, S is shared, C is chat only (the mark that the map asks for).
- **Serves:** the decision that the item shows. `WE-D` is a decision of the
  [Workflow editor prototype](./workflow-editor-prototype-catalog-decisions.md), `LP` a row of the
  [layout prototype](./chat-home-layout-prototype-catalog.md), `CM` the
  [conversation model](https://github.com/audio-dog/cogwork/issues/1525#issuecomment-7607521082), `NW`
  [no Work item waits without an owner](https://github.com/audio-dog/cogwork/issues/1681#issuecomment-7744302926),
  `TH` the [chat feature decisions](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697),
  and `WR-D` a decision of this prototype. A dash means a rule of presentation.
- **Source:** the prototype file, without the prefix `layout-prototype-`. "Inherited" means that the
  item comes from an earlier prototype and keeps its row there; this catalog lists it so that no
  build ticket misses it.
- **State:** W works in the prototype. S is shown only: the control is there and has no effect.

## What the build must not miss

The earlier catalogs keep their rows. This catalog adds what layout D changes, and it lists each
inherited item that a build ticket for the Runs or the Workflows touches. A build ticket that serves
a part of this catalog reads the whole part, the answers of the questions and the gaps, and the
assumptions.

**An answer wins over an item row.** The item rows say what the prototype does.
[Grill: the open questions of the Workflows and Runs layout catalog](https://github.com/audio-dog/cogwork/issues/1767)
answered each question and each gap on 2026-12-18, and the maintainer accepted each assumption. Each
part starts with the list of its rows that an answer changes. A build ticket cites an answer by its
ID: `Serves: WR-Q6, WR-G10`.

## Parts

- [Decisions, and what they replace](./workflows-runs-layout-prototype-catalog-decisions.md)
- [The assumptions](./workflows-runs-layout-prototype-catalog-assumptions.md)
- [The left sidebar: the structure and the filter row](./workflows-runs-layout-prototype-catalog-sidebar.md)
- [The left sidebar: the lists, the rows, and the status of a Run](./workflows-runs-layout-prototype-catalog-sidebar-lists.md)
- [The main view: a Run, a queued Run, and the Workflows mode](./workflows-runs-layout-prototype-catalog-main.md)
- [The questions and the gaps, with their answers, and what did not run](./workflows-runs-layout-prototype-catalog-open.md)

## Pictures

The pictures are of the built app, from the Scenario `layout-prototype-runs.scenario.mjs`, on
2026-12-18, at 1100 by 760.

| Picture                                                                             | What it shows                                                          |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [All](./workflows-runs-layout-prototype/d-all.png)                                  | D: no filter on. Chat threads and Run threads in one list              |
| [Needs you, a Run open](./workflows-runs-layout-prototype/d-needs-you-run-open.png) | D: "Needs you" on; a Run that waits for approval, open with its banner |
| [Runs](./workflows-runs-layout-prototype/d-runs.png)                                | D: "Runs" on: four groups with counts, and the Workflow filter icon    |
| [Runs of one Workflow](./workflows-runs-layout-prototype/d-runs-implement.png)      | D: the Workflow filter set to "Implement"; the icon has a dot          |
| [A queued Run](./workflows-runs-layout-prototype/d-queued-run.png)                  | D: a queued Run open; it has no thread yet                             |
| [Workflows mode](./workflows-runs-layout-prototype/d-workflows.png)                 | D: the Workflows button on: Workflow list, editor, chat agent          |
| [Narrow sidebar](./workflows-runs-layout-prototype/d-narrow.png)                    | D: a 13rem sidebar; the filters are one menu button with a dot         |
| [Narrow sidebar, menu](./workflows-runs-layout-prototype/d-narrow-menu.png)         | D: the menu of the filters open                                        |
| [A: Runs tab](./workflows-runs-layout-prototype/a-runs-open.png)                    | Rejected variant A: tabs at the top of the sidebar                     |
| [B: one list](./workflows-runs-layout-prototype/b-all.png)                          | Variant B: the source of the list of D, with a Workflows section       |
| [C: Runs page](./workflows-runs-layout-prototype/c-runs.png)                        | Rejected variant C: a table of Runs in the main view                   |
| [C: a Run open](./workflows-runs-layout-prototype/c-run-open.png)                   | Rejected variant C: "Runs /" at the start of the breadcrumb            |
