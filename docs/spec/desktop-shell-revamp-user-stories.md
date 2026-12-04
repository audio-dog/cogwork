## User Stories

1. As an operator, I want the engine to start automatically when I launch the app, so that the app never boots into a dead "engine off" state I have to fix every time.
2. As an operator, I want scheduling to start paused at launch, so that launching the app never silently starts spending my budget until I press start.
3. As an operator, I want one clear warning treatment when the engine is off, with a single "Turn on engine" action, so that I always know how to get back to a working state.
4. As an operator, I want a skeleton of the target surface while the app connects, with no artificial delay, so that startup feels instant instead of flashing placeholder text.
5. As an operator, I want a clear error treatment when the engine fails or the daemon is unreachable, with a single "Restart engine" action, so that recovery is one click and I am not offered useless manual retries.
6. As an operator, I want the sidebar, header, and engine toggle to stay usable while the main view shows a degraded state, so that I can still act on the engine itself.
7. As an operator, I want every side-panel surface to show the same compact off/connecting/broken vocabulary as the main view, so that the app never contradicts itself about engine state.
8. As an operator, I want an adopted engine to look exactly like a running engine, so that I am not confused by supervisor-internal jargon like "Adopted".
9. As an operator, I want paused scheduling presented calmly (a banner and a start action), not as an error, so that the deliberate default state does not read as something broken.
10. As an operator, I want to click a work item card and get a tab for that item in the side panel, so that I can drill into exactly the work I care about.
11. As an operator, I want opening an already-open item to focus its existing tab instead of duplicating it, so that the panel never fills with copies.
12. As an operator, I want item tabs titled by the work item id with the workspace in the tooltip, so that tabs stay compact but unambiguous across workspaces.
13. As an operator, I want every item tab open to be persistent (no preview state), so that a tab I opened stays until I close it.
14. As an operator, I want the item tab to open on a Main view with identity, state, triage, blockers, pull request summary, previous attempts, and metadata, so that I get context before detail.
15. As an operator, I want a running item to pulse its "Live run" sub-tab and show an "Agent is running… View live run →" affordance on Main, so that a live agent is prominent without hijacking my landing view.
16. As an operator, I want a "Pull request" sub-tab that appears only when the item has a pull request, showing checks, review, base divergence, and wait time with an "Open on GitHub" action, so that I can judge a PR without leaving the app.
17. As an operator, I want the agent's triage proposal shown on the item tab clearly marked as an AI suggestion, rendered as markdown with truncation and expand, so that I can read it without mistaking it for a system fact.
18. As an operator, I want to approve or reclassify a Needs-a-decision item from its item tab, so that triage is one click from the drill-in.
19. As an operator, I want to cancel and park a running run from the item tab, so that I can stop an agent that is going wrong.
20. As an operator, I want all item-tab actions to carry equal visual weight, so that the app does not pick a "primary" action for me.
21. As an operator, I want a live run rendered as a natural prose conversation where reasoning, tool calls, and diffs collapse to one-line rows I can expand, so that I can follow the agent without drowning in raw events.
22. As an operator, I want consecutive tool rows folded behind a "+N previous tool calls" toggle with only the newest visible, so that tool-dense runs stay readable.
23. As an operator, I want a pinned "Now" line with run status, stage, elapsed, and tokens above the transcript, so that I always see what the agent is doing this second.
24. As an operator, I want transcript prose rendered as markdown with syntax-highlighted code and diffs, so that agent output reads the way it was written.
25. As an operator, I want auto-scroll to the live edge with a jump-to-latest button, so that I can scroll back without losing the live tail.
26. As an operator, I want to expand a previous attempt and read its transcript in place, so that I can compare what past runs did.
27. As an operator, I want one Attention list of everything that needs a person, sorted most-urgent first, so that I always know what to look at next.
28. As an operator, I want attention items named "Needs a decision" and "Ready to merge" in plain language, so that I do not have to learn internal jargon like self-halt or merge gate.
29. As an operator, I want attention rows to show only deterministic signals (kind, id, title, workspace, wait time or reason, PR status dots), so that a glanceable list is never padded with AI prose.
30. As an operator, I want to click anywhere on an attention row to open the item tab, so that the list is a launcher and the acting happens in one place.
31. As an operator, I want a segmented kind filter (All · Needs a decision · Ready to merge) with counts on every segment, so that I can scope the list with zero ambiguity about what is selected.
32. As an operator, I want a workspace funnel filter with a multi-select menu and a slim summary banner with Clear, so that filtering by workspace never grows the header no matter how many workspaces I have.
33. As an operator, I want a quick-open button on each attention row that opens the PR on the code host or the ticket on its tracker (GitHub or Linear), so that I can jump to the source in one click.
34. As an operator, I want an Activity tab in the side panel showing a live Now zone (running agents, scheduler in-flight/limit, engine and connection state) over an event log, so that I can confirm the engine works at a glance.
35. As an operator, I want each running agent collapsed to one live heartbeat row that updates in place and opens its run transcript on click, so that runs never flood the log with per-delta rows.
36. As an operator, I want the event log to include all daemon event types (including item removals and workspace changes that are dropped today) plus engine on/off, connection lost/restored, and stream errors, so that nothing that happened is invisible.
37. As an operator, I want event rows with relative time, a type indicator, a one-line human summary, and a link to the run or item involved, so that I can read the log without decoding payloads.
38. As an operator, I want to expand any event row to its raw payload, so that debug depth is always one click away.
39. As an operator, I want minor events hidden by default behind a "Show / Hide minor events" toggle, so that the default view stays calm.
40. As an operator, I want a "Pause / Resume new events" toggle that freezes the visible log, so that I can inspect a row while events keep arriving.
41. As an operator, I want to filter events by type and by free text, and to click an entity to scope to it, so that I can isolate one run or item's story.
42. As an operator, I want errors emphasized in the log, so that failures stand out from routine flow.
43. As an operator, I want to open Settings from the account menu at the bottom-left of the sidebar, so that settings are where every desktop app puts them.
44. As an operator, I want Settings to take over the left sidebar with a "Back to app" control, so that I stay oriented inside the same window instead of a modal.
45. As an operator, I want to search settings from the sidebar and jump straight to a highlighted setting, so that I never hunt through categories.
46. As an operator, I want settings grouped into General, Appearance, and Engine pages with card-style rows (title and description left, control right), so that each setting explains itself.
47. As an operator, I want a theme picker with system/light/dark preview tiles that applies immediately, so that I can see what I am choosing.
48. As an operator, I want a close-to-hide switch, scheduler concurrency steppers, and a daily budget input in Settings, so that the engine's behavior is configurable without editing files.
49. As an operator, I want Settings to work with the daemon disconnected, so that theme and local preferences never depend on the engine.
50. As an operator, I want calm empty states rendered with one consistent treatment across the Feed and every side-panel tab, so that "nothing here" never looks broken.
51. As a developer of the shell, I want a pure `(enginePhase, boardResult) → treatment` function to own the degraded states, so that the mapping is unit-testable and cannot drift per surface.
52. As a developer of the shell, I want one unified renderer event source feeding the Activity tab, so that the view lands on clean ground instead of re-merging streams in components.
