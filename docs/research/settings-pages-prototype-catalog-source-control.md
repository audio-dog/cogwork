# Catalog of the Settings pages prototype: Source control & issues, Worktrees, About

First pass. The maintainer did not review these rows. Prototype: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Terms. "Source mark": the small icon on a row that shows where the value comes from (Project, Project file, machine, default). "Fold": a line that a click opens and closes. "Fixture": data that is written in the prototype code and is not real.

## Source control & issues

### Section "Repositories"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-300 | "Automatically pull". Text: "Keeps the default branch current when the checkout has no local changes or commits." Switch. Default: off. A Project can override it. | S | GI-13 | `settings/ProjectDefaultsSettings.tsx` | W |
| SP-301 | "Git fetch interval". Text: "Refresh remote branch status in the background." A number of seconds and a switch. Default: 30. Off shows "Off". Machine only. | S | GI-25 | `settings/BackgroundActivitySettings.tsx` | W |

### Section "Version Control"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-302 | Icon button in the section header. Tooltip: "Rescan Git and hosting integrations". | S | GI-05, GI-06 | `settings/SourceControlSettings.tsx` | S |
| SP-303 | Row "Git" with the Git icon, a green dot, the version, and the text "Available". A switch that a person cannot change ("Git availability"). | S | GI-05, GI-06 | `settings/SourceControlSettings.tsx` | S |

### Section "Source control providers"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-304 | Row "GitHub" with the icon, a status dot and the version of `gh`. Text: "Authenticated as" and the account. The account is blurred; a click shows it. | S | SC-01a, GC-70 | `settings/SourceControlSettings.tsx` | W |
| SP-305 | The same row when each host is off and no token is saved: badge "Not authenticated", text "Every GitHub host is turned off.", grey dot. | S | SC-01a | `settings/SourceControlSettings.tsx` | W |
| SP-306 | Switch on the GitHub row. Tooltip: "Offer when adding or publishing a project". | C | SC-01a | `settings/SourceControlSettings.tsx` | W |
| SP-307 | Arrow button "Toggle GitHub details". It opens the token block and the accounts block. | C | SC-01a | `settings/SourceControlSettings.tsx` | W |
| SP-308 | Token block, text: "A token saved here is used before `GH_TOKEN` and the `gh` login, so GitHub works without the GitHub CLI. Give it read and write access to pull requests and contents." Link "Create a token". | S | SC-01a, GC-70 | `settings/SourceControlTokenSettings.tsx` | W |
| SP-309 | Input "Host". Default: `github.com`. | S | SC-01a | `settings/SourceControlTokenSettings.tsx` | W |
| SP-310 | Secret input "Token". Placeholder "Not set", or "Stored secret, enter a new value to replace". | S | SC-01a, GC-70 | `settings/SourceControlTokenSettings.tsx`, `settings/SecretInput.tsx` | W |
| SP-311 | Status line "No token saved; Cogwork uses GH_TOKEN or the gh login." or "Saved for ${hosts}." Buttons "Save" and "Remove". | S | SC-01a, GC-70 | `settings/SourceControlTokenSettings.tsx` | W |
| SP-312 | Accounts block, text: "Choose which `gh` login each GitHub host uses, or turn a host off." An eye button shows or hides all accounts. | S | SC-01a, GC-70 | `settings/SourceControlAccountSettings.tsx` | W |
| SP-313 | For each host: the host name and a switch "Use GitHub on ${host}". | S | SC-01a, GC-70 | `settings/SourceControlAccountSettings.tsx` | W |
| SP-314 | For a host with two logins or more: select "Account" with "Active gh account (${account})" and one item for each login. | S | SC-01a, GC-70 | `settings/SourceControlAccountSettings.tsx` | W |
| SP-315 | For a host with one login: "Signed in as" and the account. | S | SC-01a | `settings/SourceControlAccountSettings.tsx` | S |

### Section "Issue trackers"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-316 | Row "Linear" with the icon, a status dot and the workspace name. Summary: "Connected as ${account} · ${n} project(s) linked", or "Connected as ${account} · no projects linked yet. Link one to a Linear team to list its issues.", or "Not connected. Add your personal API key to list its issues." Arrow button "Toggle Linear details". | S | IS-04 | `settings/IssueTrackerSettings.tsx`; `packages/client-runtime/src/state/issueTrackers.ts` | W |
| SP-317 | "Personal API key". Text: "Stored in the Credential store." Link "Create one". Secret input; Enter or a click outside saves the key. | S | IS-04, SE-05 | `settings/IssueTrackerSettings.tsx` | W |
| SP-318 | Icon button "Disconnect Linear" (shows when connected). | S | IS-04 | `settings/IssueTrackerSettings.tsx` | W |
| SP-319 | Badge "Credential rejected" and the summary "The saved credential was rejected." | S | IS-04 | `settings/IssueTrackerSettings.tsx` | W (type the key `rejected`) |
| SP-320 | "Projects". Text: "Pick one or more Linear teams for each project. Their issues list beside the repository's own, and agents file new issues in the first one unless asked for another." | S | IS-04, IS-06 | `settings/IssueTrackerSettings.tsx` | S |
| SP-321 | One row for each Project: a select with many values (the teams). Empty value: "Not bound". | S | IS-04, IS-06 | `settings/IssueTrackerSettings.tsx` | W |

### Section "Commits & pull requests"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-322 | "Commit and pull request writing". Select: "Repository conventions", "Conventional Commits", "Custom instructions". The description follows the value. A Project can override it. | S | MO-11a, SC-02 | `settings/SourceControlWritingSettings.tsx` | W |
| SP-323 | Text area below the row for "Custom instructions". Placeholder: "Keep commit subjects under 60 characters. Keep pull request descriptions short and plain." | S | MO-11a, SC-02 | `settings/SourceControlWritingSettings.tsx` | W |
| SP-324 | In the fold "Advanced": "Follow pull request templates". Text: "Use the repository's pull request template when it has one." Switch. Default: on. | S | SC-02 | `settings/SourceControlWritingSettings.tsx` | W |
| SP-325 | In the fold "Advanced": "Source control writer model". A switch, and a model select when the switch is on. Default: off. | S | MO-11a | `settings/SourceControlWritingSettings.tsx` | W (fixture models) |

## Worktrees

### Section "Creation"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-326 | "Worktree location". Text input, placeholder "Default". Machine only. | S | GI-08, GC-10 | `settings/StorageSettings.tsx` | W |
| SP-327 | "Start from remote". Switch. Default: on. A Project can override it. | S | GI-16 | `settings/WorktreesSettings.tsx` | W |
| SP-328 | In the fold "Advanced": "Submodules". Select: "Recursive", "Top level only", "Skip". The Project file can hold it. | S | GI-08, PF-05 | `settings/ProjectDefaultsSettings.tsx` | W |

### Section "Branches"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-329 | "Worktree branch naming". Select: "Static prefix", "Semantic prefix", "Custom instructions". | S | GI-04 | `settings/BranchNamingSettings.tsx` | W |
| SP-330 | "Branch prefix" (shows for "Static prefix"). Text input, placeholder "No prefix". Default: `cogwork`. | S | GI-04 | `settings/BranchNamingSettings.tsx` | W |
| SP-331 | "Branch naming instructions" (shows for "Custom instructions"). Text area. | S | GI-04 | `settings/BranchNamingSettings.tsx` | W |

### Section "Cleanup"

Each rule is its own setting. A Project can override each rule. The Project file cannot hold a rule (PF-06).

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-332 | "Delete worktrees with deleted threads". Switch. Default: off. | S | GI-09, GC-30 | `settings/StorageSettings.tsx` | W |
| SP-333 | "Delete merged or closed worktrees". Text: "Remove worktrees whose pull request is closed, or is merged with its commits included in the default branch." Switch. Default: on. | S | GI-09, GC-31 | `settings/StorageSettings.tsx` | W |
| SP-334 | "Delete inactive worktrees". A number of days and a switch. Default: 30 days. | S | GI-09, GC-31 | `settings/StorageSettings.tsx` | W |
| SP-335 | "Delete now". Text: "Last run ${when}. ${size} recovered." and, with failures, "${n} item(s) couldn't be removed." With no rule on: "Turn on a cleanup rule to use this." and the button is disabled. Button "Delete now". | S | GI-09 | `settings/StorageSettings.tsx` | W (the report becomes empty) |
| SP-336 | Fold "Last run" with a summary such as "2 removed, 1 kept, 1 failed". | S | GI-09 | `settings/StorageSettings.tsx`, `settings/FoldedSettingsSection.tsx` | W |
| SP-337 | In the fold, one row for each result: the folder name, the reason, "Project", "Folder", "Thread", and the size. With no result: "Nothing needed cleanup." | S | GI-09 | `settings/StorageSettings.tsx` | S |
| SP-338 | In the fold "Advanced": "Delete settled worktrees". A number of days and a switch. Default: off. | S | GI-09 | `settings/StorageSettings.tsx` | W |
| SP-339 | In the fold "Advanced": "Delete unchanged worktrees". Switch. Default: off. | S | GI-09 | `settings/StorageSettings.tsx` | W |
| SP-340 | In the fold "Advanced": "Keep worktrees with local changes". Select: "Any local files", "Uncommitted changes", "Edited tracked files". The description follows the value. | S | GI-09, GC-32 | `settings/StorageSettings.tsx` | W |

## About

### Section "App"

| ID | Item | Sys | Serves | Source | State |
|---|---|---|---|---|---|
| SP-341 | "Version" and the version number. A click on the number copies it. Tooltip: "Copy version". Text: "Current version of the application." | C | none | `settings/AboutVersionTitle.tsx`, `settings/SettingsPanels.tsx` | W |
| SP-342 | "cogwork command". Not installed: "Run Cogwork's CLI as `cogwork` from any terminal." and the button "Install". Installed: "Installed at ${path}. Open a new terminal to use it." and the button "Remove". | C | ST-29 | `settings/CliCommandSettingsRow.tsx` | W (local state only) |
| SP-343 | "Welcome page". Text: "See your agents and import projects." Button "Open". | C | PS-02 | `settings/SettingsPanels.tsx` | S |

## Different from t3code, on purpose

| ID | What | Reason |
|---|---|---|
| SP-344 | "Git fetch interval" is a row of Source control & issues › "Repositories". In t3code it is in the dialog "Background Activity" on Maintenance. | Cogwork has no Maintenance page. The row is near "Automatically pull", which also keeps the remote state current. |
| SP-345 | "Git fetch interval" uses a switch and a number field, with a minimum of 5. t3code uses a stepper where 0 is off. | The frame has one number control. It prints "day" for the value 1 with any unit. |
| SP-346 | "Automatically pull" has one description. t3code has a machine text and a Project text. | The source mark shows that a Project can override the value. |
| SP-347 | The sections Version Control, Source control providers and Issue trackers stay active when a Project is selected. A row of a machine-only setting goes inactive. | These sections hold credentials and scan results, not settings. t3code shows them the same way. |
| SP-348 | "Stored on the server." is "Stored in the Credential store." "the server uses" is "Cogwork uses". | SE-05. Cogwork has one machine. |
| SP-349 | The writer model control is a plain select of three models. t3code has a model picker and a traits picker. | The model picker is a part of the Harnesses page. |
| SP-350 | The writer model text has no "or bookmark" and no "configured for this environment". | "bookmark" is a Jujutsu word. Cogwork has one machine. |
| SP-351 | The custom writing instructions are a second setting with no row. They have no source mark and no reset button. | The frame gives one setting to one row. |
| SP-352 | The cleanup rules have no row "Automatic worktree cleanup" (Inherit, Off, Custom). | Decision for the prototype: each rule is its own setting that a Project can override. |
| SP-353 | "Delete merged worktrees" is "Delete merged or closed worktrees", with a new description. Its default is on. | GC-31. |
| SP-354 | "Delete inactive worktrees" has the default 30 days. | GC-31. |
| SP-355 | "Delete now" and "Last run" are in Worktrees › "Cleanup", after the three main rules and before "Advanced". In t3code they are on Maintenance. | Cogwork has no Maintenance page. They run and report the cleanup rules. |
| SP-356 | A "Last run" result has no line "Machine". | Cogwork has one machine. |
| SP-357 | "Worktree location" says "Leave empty to use the Cogwork Data folder." | GC-10. |
| SP-358 | "Worktree location" stays visible and inactive when a Project is selected. t3code hides it. | The frame shows a machine-only row as inactive, with a tooltip. |
| SP-359 | The Welcome page text has no "and set up your phone". | Mobile is out of scope. |
| SP-360 | The About page has no section "Legal". | The survey defers the two rows. |

## Left out

| Row of t3code | Proposal (Defer/Reject) | Reason or feature ID |
|---|---|---|
| Remove agent credits when merging | Reject | SC-15 |
| Default merge method | Reject | SC-22 |
| Jujutsu row ("Coming Soon") | Defer | No feature has a second version control system. |
| Rows of hosts other than GitHub | Defer | SC-01b |
| Sign in with the GitHub app, and the divider "Or use your own credentials" | Defer | SC-17 |
| Jira tracker | Defer | IS-05 |
| Another account ("Add account") | Defer | No feature has many accounts for one tracker. |
| Review guides (beta), Review guide model, Review guide instructions | Reject | SC-07 |
| Loading rows, "Nothing detected yet", "Could not load issue trackers" with "Retry" | Defer | The prototype has no load step. The rows are In (GI-05, IS-04). |
| Account notes: "The chosen login is no longer signed in…", "${account} can't be used…", "${variable} is set on the server…" | Defer | No fixture. The rows are In (SC-01a). |
| Automatic worktree cleanup (Inherit, Off, Custom) | Reject | Replaced by one setting for each rule (SP-352). |
| Update button on "Version", Update track | Defer | ST-14b |
| Organization | Reject | ST-13 |
| Mobile app | Reject | RM-13 |
| States of the command row: a different command runs first, not on PATH, "Add to PATH" | Defer | Not built in the prototype. They are In (ST-29). |
| Privacy policy | Defer | The text is about telemetry (near ST-17). |
| Open source licenses | Defer | XX-6 |

## Open, for the maintainer

| ID | Question | What the prototype does |
|---|---|---|
| SP-Q300 | Does "Git fetch interval" stay in "Repositories", or does it go to a different section? | It is the second row of "Repositories". |
| SP-Q301 | What are the minimum and the off value of "Git fetch interval"? | Minimum 5 seconds. A switch turns it off. |
| SP-Q302 | Does the GitHub row keep the switch "Offer when adding or publishing a project"? Cogwork has one host (A3). | The switch shows and changes no other thing. |
| SP-Q303 | Is the summary word "Authenticated as" (t3code source) or "Signed in as" (survey)? | "Authenticated as". |
| SP-Q304 | Is "Stored in the Credential store." the right text for a saved key? | It uses this text for the Linear key. |
| SP-Q305 | Does GitHub Issues need a row in "Issue trackers"? | No row. Linear is the only row. |
| SP-Q306 | Do the custom writing instructions need a source mark and a reset of their own? | They have none. |
| SP-Q307 | Which words name the "merged or closed" rule? | Title "Delete merged or closed worktrees" and a new description (SP-333). |
| SP-Q308 | Where do "Delete now" and "Last run" go in "Cleanup"? Do they show when a Project is selected? | Before "Advanced". They show at each level. "Delete now" runs the rules of all Projects. |
| SP-Q309 | What is the example in the placeholder of "Branch naming instructions"? t3code has "Use julius/ followed by…". | The t3code text is not changed. |
| SP-Q310 | Is the default branch prefix `cogwork`? | Yes. No decision gives it. |
| SP-Q311 | Do Scratch folders get cleanup rows (GC-33)? Does the sparse pattern file get a row (PF-05)? | No rows. t3code has none. |
| SP-Q312 | Does About keep the "Welcome page" row? | The row shows. The button does nothing. |
