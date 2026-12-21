# The questions and the gaps, with their answers, and what did not run

Part of the [catalog of the Workflows and the Runs in the main layout](./workflows-runs-layout-prototype-catalog.md). Read "How to read a row" there first.

[Grill: the open questions of the Workflows and Runs layout catalog](https://github.com/audio-dog/cogwork/issues/1767)
answered each question and each gap on 2026-12-18. No question is open. An answer wins over an item
row of the catalog: the item rows say what the prototype does.

- **By:** M is a decision of the maintainer. A is a decision of the agent, from
  `docs/agents/technical-disposition.md`, the t3code source and the earlier decisions; the maintainer
  saw the complete table and accepted it. The names in bold in a Reason are heuristics of that
  document.
- **Labels:** [R] ran, [S] read in source, [I] inference. t3code is the copy in `.repos/t3code` on
  2026-12-18.

## Parts

- [The questions about the filters, the search and "Needs you"](./workflows-runs-layout-prototype-catalog-open-filters.md): WR-Q1, WR-Q4, WR-Q5, WR-Q8 to WR-Q11, WR-Q13, WR-Q15.
- [The questions about a row, its status and its actions](./workflows-runs-layout-prototype-catalog-open-rows.md): WR-Q2, WR-Q3, WR-Q6, WR-Q7, WR-Q12, WR-Q14, WR-Q16 to WR-Q18.
- [The gaps for the build](./workflows-runs-layout-prototype-catalog-open-gaps.md): WR-G1 to WR-G12.

## What did not run

- **The dark theme.** The pictures are in the light theme.
- **A real Run.** A Scenario cannot start a Run (`packages/scenarios/AGENTS.md`). Each Run is mock
  data.
- **"Stop run", and a message into the thread of a Run that the person sends during the Run.** The
  thread runs a script.
- **The Scenario** `layout-prototype-runs.scenario.mjs` passed in the built app for variants A, B, C
  and D, with no error in the window. For D it opened a Run from Needs you, turned the filter to All,
  opened a queued Run from Runs, chose the Workflow filter, opened and closed the Workflows mode,
  and opened the menu of the filters in a 13rem sidebar. In the dev app of the maintainer, the agent
  measured the filter row over the debug port: the chips and the Workflow filter take 217 px of the
  228 px of the row, at the width that the maintainer set (about 268 px). At the default width of
  16rem the row has about 239 px.
