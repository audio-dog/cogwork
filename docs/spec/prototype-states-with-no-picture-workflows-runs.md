# Prototype states with no picture: the Workflows and the Runs in the main layout

This file is one part of [Prototype states with no picture](./prototype-states-with-no-picture.md). That file explains the kinds of reason and the mark "(part)".

The prototype is the Workflows and the Runs in the main layout ([#1755](https://github.com/audio-dog/cogwork/issues/1755)). Its address is `/layout-prototype?layout=D`. Its catalog is [workflows-runs-layout-prototype-catalog.md](../research/workflows-runs-layout-prototype-catalog.md). The mock data is the fixed list of Runs and threads of the prototype.

| Rows          | State with no picture                                                    | Reason                                                                                    |
| ------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| WR-62         | The Run banner with the word "Queued"                                    | **Not in the merged prototype**: a queued Run shows the notice and no banner (WR-65).     |
| WR-64         | A question of the agent in the timeline of the Run that needs input      | **No data**: "Release Notes Wording" runs the idle script. The banner says "Needs input". |
| WR-64         | A message of the person in the thread of a Run                           | **Motion**: a sent message starts a reply that streams for about 10 seconds.              |
| WR-46         | The card status "Waiting {time}" on a Run thread                         | **No data**: no Run in the mock data waits for background work. The other words show.     |
| WR-81         | The prototype bar in the Workflows mode                                  | **Not product**: the built app hides the bar.                                             |
| WR-G3, WR-G12 | An empty text for Runs, for Needs you, for a Workflow filter with no Run | **Not in the merged prototype**: the pictures show the list with nothing.                 |

- WR-64, the question: the timeline has no question. The approval has a picture (`workflows-runs-run-needs-approval`).
- WR-64, the message: the mock data of "Panel Focus Loss" has later messages (`continuedAfterRun`). They are not in the timeline.
- WR-G3, WR-G12: the pictures are `workflows-runs-runs-project-scope-no-run`, `workflows-runs-runs-workflow-chosen-no-run` and `workflows-runs-needs-you-none`.
