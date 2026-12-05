## Solution

Build the five decided surfaces on the existing shell (custom title bar, collapsing sidebar, tabbed/resizable side panel — already on main), following the designs locked on the map:

1. Flip the launch defaults: the engine starts **on**, scheduling starts **paused**. One shared, subscription-aware **degraded gate** then owns the Off / Connecting / Broken treatments across the whole shell, with a compact echo in every side-panel surface.
2. The side panel gains **per-item tabs**: clicking a work item card opens a persistent, deduped tab titled by its work item id, with sub-tabs `Main | Live run | Pull request`, triage approve/reclassify, blockers, previous attempts, metadata, and the **run transcript** (Conversation + Now) rendered live.
3. The **Attention tab** becomes a filterable launcher: one flat urgency-sorted list of **Needs a decision** and **Ready to merge** rows, deterministic signals only, a segmented kind filter with counts, and a workspace funnel filter.
4. The **Activity tab** moves into the side panel as a two-zone Transcript surface: a compact live **Now** panel over a newest-at-top event log, backed by a new **unified renderer event source** (prefactor) that merges daemon events with synthesized engine-lifecycle events.
5. A **Settings** experience: the account menu swaps the left sidebar into settings navigation with embedded search, and grouped card-row pages (General · Appearance · Engine) with a theme preview picker.

Already landed on main and **not** part of this spec's work: the app shell frame (#8), Board/Inbox deletion (#9), the Feed spotlight + ledger build (#35 / PR #36), the old-shell dead-code cleanup including the Lanes view and the `_connected` layout (#20 / PR #46), the shadcn chat primitives (#10), and the `InputGroup` + menu fixes (PR #45).
