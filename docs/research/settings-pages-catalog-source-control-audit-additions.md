# Settings pages catalog: Source control & issues, audit additions

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Source control & issues](./settings-pages-catalog-source-control.md). An independent audit of 2026-12-18 compared the catalog with the code, with the survey of t3code and with the Git decisions (GC-…). These rows continue the tables of the [build notes](./settings-pages-catalog-source-control-build-notes.md). No item row was missing: each text of the code is in the item rows.

A t3code path starts at `.repos/t3code/apps/web/src/components/`.

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-SC-117 | The detail after the summary of the GitHub row: "Authenticated as ${account} · ${detail}" and "Authenticated · ${detail}", when the scan gives a detail text. | The fixture has no detail. | `settings/SourceControlSettings.tsx:191-211` |
| SP-SC-118 | The credential order of GC-70, for each GitHub host: the token saved here, then `GH_TOKEN` in the environment of the daemon, then the `gh` token of the picked login or of the active login. The page has no control that selects a GitHub credential for one Project, and the build must not add one. Cogwork shows no warning when the shell of the agent uses a different account. | The prototype has no credential. | GC-70 |
| SP-SC-119 | The fetch interval is also the interval at which the daemon reads the Git status again for the diff pane. "Off" stops the two. | The prototype keeps only the value. | GC-44, GI-25 |
| SP-SC-120 | The writing settings apply when a person leaves the commit message or the pull request text empty: then a Harness writes it. The author of a commit comes from the Git configuration of the person, and Cogwork adds no trailer. So the page has no setting for agent credits (see "Left out": SC-15). | Not a UI fact of this page. | GC-61, MO-11a |
| SP-SC-121 | The writer model also writes the branch name of a chat thread after its first message, with the settings of Worktrees › "Branches". A Run does not use it for its branch: that name comes from the link key of the Work item. | Not a UI fact of this page. | GC-14 |
| SP-SC-122 | The state "Custom instructions" with an empty text. The build must decide what the model gets (the repository conventions, or no style) and whether the row says so. | The prototype saves the empty text and shows nothing. | Cogwork (`source-control.tsx` `WritingInstructions`) |
| SP-SC-123 | The text area of the custom instructions keeps a draft only until the cursor leaves it. The build must keep a text that a person typed when the page closes or the level changes before that, or it must save on each pause. The same for the key field of Linear and the token fields. | The prototype saves on blur only. | Cogwork |
| SP-SC-124 | A way to pick the team where an agent files a new issue, when a Project has two teams or more. Today it is the first team that a person clicked, and the button text shows the teams in that order with no mark for the first. | The select with many values has no order control. | Cogwork (`source-control-trackers.tsx`); IS-06 |
| SP-SC-125 | The problem display A for the keys of this page: the banner (SP-FR-144) and the warning line of the row (SP-FR-146). The custom instructions have no row of their own, so a problem of `sourceControl.writingInstructions` needs a place: the row "Commit and pull request writing". | The shared row shows the problems of its own key only. | SP-D16; Cogwork |
| SP-SC-126 | The focus after an action: after "Save" or "Remove" of a token the focus stays in the token block; after "Disconnect Linear" the button goes, and the focus must go to the key field. | The prototype does not move the focus. | Cogwork |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-SC-127 | The row "Git" has no arrow button and no details. In t3code each row of "Version Control" has an arrow button ("Toggle ${label} details"). | The Git row of the prototype has no content for the details. |
| SP-SC-128 | The aria label of the reset of "Automatically pull" is "Reset Automatically pull to default". t3code: "Reset automatic pull to off". | The frame makes one aria label from the title of the row (SP-FR-166). |
| SP-SC-129 | The token status says "No token saved; Cogwork uses GH_TOKEN or the gh login." t3code: "No token saved; the server uses ${envVar} or the ${cliName} login." | Cogwork has one machine and one host kind. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| The validation text "Enter the ${field} first." of an issue tracker | Defer | IS-05. It is for the extra fields of a tracker. Linear has none. |
| The section "Server environment" and the hiding of "Issue trackers" when the server has no tracker | Reject | Remote is out of scope. Cogwork always has Linear. |
| The dialog rows of "Background Activity" other than "Git fetch interval": "Provider health interval", "Host power monitor", "Idle host monitor", the four pause switches | Defer | No feature row. |
| Maintenance › "Diagnostics" ("View diagnostics") | Defer | ST-16 |
| Environments › This app › "Local environment" | Reject | RM-10 |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-D15 | Which words name the two levels on this page? | Set A: "Applying settings for", "All projects", "Reset to default", "Reset to inherited value", "Saved on this machine. Select All projects to change it." |
| SP-D16 | How does a problem of a Settings file show on this page? | Display A: the banner at the top of the page and the warning line at the row. |

## Survey rows that are on other pages

The survey lists three Maintenance rows of t3code that serve an In feature. They are not on this page. The audit found each one in a different part of the catalog: "Keep awake while agents work" (General), "Continue threads after restarts" (Threads, SP-TH-35), "Provider update checks" as "Harness update checks" (Harnesses › Advanced).
