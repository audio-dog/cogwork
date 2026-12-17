# Catalog of the Settings pages prototype: Threads

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

How to read the tables:

- **Sys.** C = chat only. S = shared by the chat and the AFK system (the system that runs Work items with no person present). A = AFK only.
- **Source.** A path in `.repos/t3code/apps/web/src/components/`. `settings/` is the folder of the Settings pages of t3code. "Cogwork" = t3code does not have the item.
- **State.** W = the control works in the prototype. S = shown only.
- **Machine only.** A Project cannot override the setting. With a Project selected, the row shows but the control is read-only.
- **Source mark.** The small icon next to a row title that shows where the value comes from (the Project, the Project file, the machine, or the default).

## Threads

### New projects

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-200 | "Add project starts in". Text: "Leave empty to use "~/" when the Add Project browser opens." A text input with the placeholder `~/`. Machine only. | C | PJ-18 | `settings/SettingsPanels.tsx:2017-2047` | W |
| SP-201 | "Clone into host folders". Text: "Clones go to github.com/owner/repo under the folder above, like ghq." A switch, off by default. Machine only. | C | PJ-18 | `settings/SettingsPanels.tsx:2048-2071` | W |

### New threads

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-202 | "Model". A select with "Automatic" and six fixture models, each shown as "Harness · model". Machine text: "Default model for new threads. Projects can override it." With "Automatic": "Default model for new threads, selected automatically. Projects can override it." Project text: "Model for new threads in this project." | S | MO-01, MO-07 | `settings/ProjectDefaultsSettings.tsx:139-221` | W |
| SP-203 | The effort select of "Model": "Low", "Medium", "High". It does not show for "Automatic". | S | MO-07 | `settings/ProjectDefaultsSettings.tsx:139-221` | W |
| SP-204 | A status line below "Model" when the Harness of the model is off: "OpenCode is turned off." (one fixture model). | S | MO-01 | `settings/ProjectDefaultsSettings.logic.ts:59-62` | S |
| SP-205 | "Permissions". A select. Each option has a label and a line of text: "Supervised" ("Ask before commands and file changes."), "Auto-accept edits" ("Auto-approve edits, ask before other actions."), "Auto" ("Supported providers approve routine actions; others still ask."), "Full access" ("Allow commands and edits without prompts."). Default: Full access. A Project can override it. The Project file cannot hold it. | S | MO-06, ST-31, PF-04 | `settings/ProjectDefaultsSettings.tsx:366-437`, `chat/runtimeModeConfig.ts:25-41` | W |
| SP-206 | "Workspace". A select: "Current checkout", "New worktree". Machine text: "Where new threads start. Projects and their Project file can override it." Project text: "Where new threads in this project start." | S | GI-01, PF-05 | `settings/ProjectDefaultsSettings.tsx:222-268` | W |

### Snooze

The section shows only when no Project is selected.

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-207 | "Snooze options". Text: "Choices in every snooze menu, listed soonest first. Weekdays mean the next one after today." A list editor below the text. A reset button puts the five default options back. | C | TH-46 | `settings/SnoozePresetsSettings.tsx:150-248` | W |
| SP-208 | In each option, a "When" select: "In", "Today", "Tomorrow", and the seven weekday names. | C | TH-46 | `settings/SnoozePresetsSettings.tsx:250-511` | W |
| SP-209 | For "In": an "Amount" field with the buttons "Decrease" and "Increase", and a "Unit" select: minute, hour, day. | C | TH-46 | same file | W |
| SP-210 | For a day: the word "at" and a "Time" input. | C | TH-46 | same file | W |
| SP-211 | In each option, a preview of its menu label, or one of the notes "Passed for today", "Duplicate of an option above", "Same time as an option above". | C | TH-46 | same file | W |
| SP-212 | In each option, a remove button (aria label "Remove snooze option N"). | C | TH-46 | same file | W |
| SP-213 | Below the list: "Menu now: …" with the options joined by " · ", or "Menus offer only Custom…" when the list is empty. | C | TH-46 | same file | W |
| SP-214 | Button "Add option". At eight options it is off and the text is "Up to 8 options". | C | TH-46 | same file | W |

### Usage limits

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-215 | "Fallback model". Text: "Used for new threads when the default model's provider is out of usage." A select with "None" and the fixture models. Machine only. | S | PJ-17, HA-22 | `settings/ProjectDefaultsSettings.tsx:270-349` | W |
| SP-216 | The effort select of "Fallback model". It shows only when a model is set. | S | PJ-17 | same file | W |
| SP-217 | "Runs use the fallback model". Text: "Start a Run on the fallback model when the model of the Run is out of usage." A switch, off by default. A Project can override it. | A | HA-29 | Cogwork | W |
| SP-218 | "Resume after usage limits". Text: "Automatically resume threads when their usage limits reset. You can cancel auto-resume in each thread." A switch, off by default. Machine only. | S | TC-14, HA-24 | `settings/SettingsPanels.tsx:2083-2098` | W |
| SP-219 | "Snooze until limits reset". Text: "Snooze threads until their usage limits reset. Enable auto-resume to continue the agent after the reset." A switch, off by default. Machine only. | C | TC-14, TH-16, HA-24 | `settings/SettingsPanels.tsx:2099-2114` | W |

### Restarts

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-220 | "Continue threads after restarts". Text: "Automatically resume interrupted threads after an update, crash, or machine restart." A switch, on by default. A Project can override it. | S | TC-09 | `settings/SettingsPanels.tsx:2387-2526` (the Maintenance page of t3code) | W |

### Auto-settle

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-221 | "Auto-settle merged threads". Text: "Settle a thread when its pull request merges. Closed pull requests still settle automatically." A switch, on by default. | C | TH-19 | `settings/SettingsPanels.tsx:2119-2147` | W |
| SP-222 | "Auto-settle inactive threads". Text: "Sidebar threads with no activity for this long settle automatically." A switch. On writes 7 days. Off writes no value. | C | TH-19 | `settings/SettingsPanels.tsx:2149-2180` | W |
| SP-223 | "Days of inactivity before auto-settle". Text: "Any new activity un-settles a thread automatically." A number input, 1 to 90. It shows only when SP-222 is on. | C | TH-19 | `settings/SettingsPanels.tsx:2181-2196` | W |
| SP-224 | "Keep threads with a PR". Text: "Inactivity does not settle threads with a pull request. Merge and close still do." A switch, off by default. It shows only when SP-222 is on. | C | TH-19 | `settings/SettingsPanels.tsx:2197-2214` | W |

### Text generation

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-225 | "Text generation model". Text: "For thread titles and other generated text. Source control has its own setting." A model select. Default: Codex · gpt-6-luna. | S | MO-11a, TH-12 | `settings/SettingsPanels.tsx:2219-2324` | W |
| SP-226 | The effort select of "Text generation model". Default: Low. | S | MO-11a | same lines | W |
| SP-227 | A fold with the label "Advanced" at the end of the section. A search jump to a row inside opens it. | C | — | `settings/AdvancedSettings.tsx:12-43` | W |
| SP-228 | In "Advanced": "Thread title instructions". Text: "Appended to the prompt for new and regenerated thread titles." A text area with four rows, saved when focus leaves it. Placeholder: "Keep titles to a few words. Lead with the main subject." | S | TH-46 | `settings/ThreadTitleInstructionsSettings.tsx:14-63` | W |
| SP-229 | In "Advanced": "Response streaming". A select: "Wait for the full response", "Show finished paragraphs". The description follows the value: "Text appears once the agent finishes its turn." or "Each paragraph or code block appears as soon as it is complete." | C | ST-28 | `settings/SettingsPanels.tsx:2329-2380` | W |

## Different from t3code, on purpose

| ID | What | Reason |
|---|---|---|
| SP-230 | "Continue threads after restarts" is on the Threads page, in a new section "Restarts". In t3code it is on the Maintenance page. | Cogwork has no Maintenance page. The row is not about usage limits, and a Project can override it. Its neighbours in "Usage limits" are machine only. |
| SP-231 | The text of SP-220 does not end with "on the selected environments". | Cogwork has one machine. |
| SP-232 | "Fallback model" is in "Usage limits". In t3code it is in "New threads". | A decision of the maintainer: the settings for usage limits are together. |
| SP-233 | "Fallback model" shows read-only when a Project is selected. t3code hides it. | The Project-level switch SP-217 needs the row as context. The other machine-only rows of the section act the same. |
| SP-234 | "Runs use the fallback model" is a new row. | HA-29. t3code has no Runs. |
| SP-235 | A model picker is a plain select with flat labels "Harness · model". t3code has a grouped picker. | The frame of the prototype has only switch, select, number and text controls. |
| SP-236 | Effort is its own setting for each model picker. The source mark and the reset button of the row cover the model only. The other options of a model do not show. | The frame holds one plain value for each setting key. |
| SP-237 | The "Permissions" select has no icons. | Not built. The words are the same. |
| SP-238 | "Workspace" shows a reset button at the Project level. t3code shows none there. | The frame gives each row a reset button. |
| SP-239 | The text "t3.json" in "Workspace" is "Project file". | Word rule of the prototype. |
| SP-240 | "Text generation model" does not have the sentence "Text generators from Providers also appear here." | MO-11b is Out. |
| SP-241 | In the snooze editor, "Amount" is an input with two icon buttons. The weekday names are English. The time of the previews is read one time, when the page opens. | `@cogwork/ui` has no number field. The prototype has no locale and no timer. |
| SP-242 | "Auto-settle inactive threads" and "Days of inactivity before auto-settle" are two rows on one setting key. The days row has no source mark and no read-only state. | t3code has two rows. The number control of the frame is one row with a switch and an input. |
| SP-243 | "Auto-settle" shows always. "Keep threads with a PR" has no server condition. | Cogwork has one machine and one server. |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
|---|---|---|
| Model picker: the options of a model other than effort | Defer | MO-07. The frame has no model control. |
| Empty states "No providers available", "No text generation providers available." | Defer | They need a state with no Harness. Not built. |
| Empty state "Connect an environment to choose its text generation model." | Reject | Remote is out of scope. |
| Status lines "This provider is not available on this environment.", "${provider} is unavailable." | Defer | One status line is built (SP-204). |
| Error toasts "Default model not saved", "Fallback model not saved", "Text generation model not saved" | Defer | The prototype saves in memory only. |
| The "Mixed" state of each row | Reject | Cogwork has one machine. |
| The sentence "Text generators from Providers also appear here." | Reject | MO-11b |

## Open, for the maintainer

| ID | Question | What the prototype does |
|---|---|---|
| SP-Q200 | Where is "Continue threads after restarts", and what is the title of its section? | A section "Restarts" between "Usage limits" and "Auto-settle". The title is not from t3code. |
| SP-Q201 | What are the title and the text of the HA-29 switch? | "Runs use the fallback model" / "Start a Run on the fallback model when the model of the Run is out of usage." |
| SP-Q202 | Does "Fallback model" show or hide when a Project is selected? | It shows read-only. t3code hides it. |
| SP-Q203 | Is the order in "Usage limits" correct? | Fallback model, Runs use the fallback model, Resume after usage limits, Snooze until limits reset. |
| SP-Q204 | The texts "Supported providers approve routine actions; others still ask." and "…the default model's provider is out of usage." use the word "provider". Does it become "Harness" or "Harness account"? | The t3code words stay. |
| SP-Q205 | What are the labels of the four Permission modes in Cogwork? #1689 decides how the modes work. | The four t3code labels. |
| SP-Q206 | ST-31 says the agent cannot change "Permissions". Does the row show this? | Nothing shows. |
| SP-Q207 | Is effort a part of the model value (one source mark, one reset), or its own setting? | Its own setting, with no source mark of its own. |
| SP-Q208 | Does "Workspace" have a reset button at the Project level? | Yes. t3code has none. |
| SP-Q209 | With an empty snooze list, t3code adds "Indefinitely" to each menu, so "Menus offer only Custom…" seems not reachable. Which text shows for an empty list? | "Menus offer only Custom…". |
