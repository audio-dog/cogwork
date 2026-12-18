# Settings pages catalog: Worktrees, build notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Worktrees](./settings-pages-catalog-worktrees.md). The item rows SP-WT-1 to SP-WT-54 are in that file and in [Cleanup](./settings-pages-catalog-worktrees-cleanup.md). An audit added rows to the tables of this file: they are in [Audit additions](./settings-pages-catalog-worktrees-audit-additions.md) (SP-WT-86 and up).

A t3code path starts at `.repos/t3code/apps/web/src/components/`. "Survey" is `settings-pages-prototype-survey-projects-page-4-worktrees-settings-worktrees.md`.

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-WT-55 | The real effect of "Worktree location": a new worktree goes to `<location>/<name of the Project folder>/<name from the branch>`; an empty value uses the Data folder (GC-10). Existing worktrees stay where they are. | The prototype keeps only the text. | `settings/StorageSettings.tsx:56-116`; GC-10 |
| SP-WT-56 | A check of the "Worktree location" text, and its error state: `~` at the start, a path that is not absolute, a folder that does not exist or that Cogwork cannot write. The build must decide the message and whether the bad value saves. | No check in the prototype. t3code was not read for this. | Cogwork |
| SP-WT-57 | The real effect of "Start from remote" and "Submodules" on a new worktree, for the value of the Project of the thread. | Values only. | `settings/WorktreesSettings.tsx`, `settings/ProjectDefaultsSettings.tsx:557-619`; GI-16, GI-08 |
| SP-WT-58 | The real effect of the three branch naming modes: a static prefix (the text `cogwork` and the text `cogwork/` give the same result), a prefix that the model picks, and a full name from the model with the custom instructions. | Values only. | `settings/BranchNamingSettings.tsx`; GI-04 |
| SP-WT-59 | A check of the "Branch prefix" text: characters that git does not permit in a branch name, and a maximum length. Also a maximum length for the instructions. | No check in the prototype. | Cogwork |
| SP-WT-60 | A real cleanup run for "Delete now": the daemon applies the rules of the machine and of each Project, and writes a report. | The click replaces the report with an empty fixture. | `settings/StorageSettings.tsx:511-537`; GI-09 |
| SP-WT-61 | The busy state of "Delete now": the button text is "Deleting…" and the button is disabled while the run works. A second click does nothing. | No run step. | `settings/StorageSettings.tsx:556-565` |
| SP-WT-62 | The error toasts of a run: "Cleanup failed" with the reason of the first failed result, when the run ends with failures; "Could not run cleanup" with the error text, when the run does not start or stops. (t3code adds "on ${machine}" to each title; Cogwork has one machine.) | The prototype frame has no toast. | `settings/StorageSettings.tsx:520-535` |
| SP-WT-63 | The loading and error texts of the last run in the description of "Delete now": "Loading last run…" and "Could not load the last run." | No load step. | `settings/StorageSettings.tsx:504-508` |
| SP-WT-64 | The state before the first run: "Cleanup hasn't run yet." and no fold "Last run" (SP-WT-38). The code has it; no fixture reaches it. | No fixture. | `settings/StorageSettings.tsx:508` |
| SP-WT-65 | The real report: the time of the end of the run as a relative time that stays current while the page is open, the bytes made free in a readable unit, and one result for each worktree with its outcome, reason, Project path, folder path, thread title and size. The report must stay after a restart. | Fixture report. | `settings/StorageSettings.tsx:307-436`, `:482-509` |
| SP-WT-66 | The automatic runs of the cleanup (the rules apply with no click), and the update of "Last run" on the open page after an automatic run. | The prototype has no daemon. | GC-31 |
| SP-WT-67 | The cleanup guards that no setting can turn off: a folder with an active turn, Run or terminal stays, and Cogwork never deletes a branch. A kept folder shows in the report with its reason. | Engine behaviour. | GC-32 |
| SP-WT-68 | The prompt "Delete the worktree too?" for the last thread of a worktree folder, when "Delete worktrees with deleted threads" is off. It is not on this page; it is in the delete flow of a thread. | Not a part of Settings. | GC-30 |
| SP-WT-69 | An error toast when a setting of the page does not save. | The prototype has no save step that can fail. | ADR 0062 |
| SP-WT-70 | A way for a person to see that a Project file gives a value (for example "Start from remote" is off for "cogwork" because of its Project file). After SP-D1 nothing shows it. The maintainer did not confirm this consequence. | SP-D1 removed the mark; no decision replaces it. | Review 1, "What SP-D1 changes for a person" |
| SP-WT-71 | The unit text of the number control must be right for each value and unit. Today it is "day" for 1 and "days" for each other value, which is right for this page. | Note for the shared control (see SP-SC-98). | Cogwork (`settings-prototype-row.tsx`) |
| SP-WT-72 | Enter in a text field ("Worktree location", "Branch prefix") must save, as it does in a number field. Today only a move of the cursor out of the field saves. | The shared text control has no key handler. | Cogwork (`settings-prototype-row.tsx` `TextControl`) |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-WT-73 | Each cleanup rule is its own setting that a Project can override alone. t3code has a row "Automatic worktree cleanup" (Inherit, Off, Custom) for a Project, and shows the rule rows only for "Custom". | GC-31, PF-06. Accepted with the prototype. |
| SP-WT-74 | The Project file cannot hold a cleanup key. A key there is a problem (SP-WT-27). | PF-06. |
| SP-WT-75 | "Delete merged worktrees" is "Delete merged or closed worktrees", with a new description. Its default is on. | GC-31. |
| SP-WT-76 | "Delete inactive worktrees" has the default 30 days. In t3code it is off. | GC-31. |
| SP-WT-77 | "Delete now" and "Last run" are in Worktrees › "Cleanup", after the three main rules and before "Advanced". In t3code they are on the page Maintenance. | Cogwork has no Maintenance page. They run and report the cleanup rules. |
| SP-WT-78 | A "Last run" result has no line "Machine", and the texts have no machine name before them. | Cogwork has one machine. |
| SP-WT-79 | "Worktree location" says "Leave empty to use the Cogwork Data folder." (t3code: "the T3 home folder"). | GC-10. |
| SP-WT-80 | "Worktree location" stays visible and read-only when a Project is selected. t3code hides it. | SET-19: a machine-only setting is read-only in the Project view. |
| SP-WT-81 | "Submodules" has one description. t3code has a machine text ("… Projects and their t3.json can override it.") and a Project text. | The frame gives one description to a setting. No mark shows the source (SP-D1). |
| SP-WT-82 | The Project file has priority over the machine value. In t3code a machine value has priority over `t3.json`. | ADR 0062 (SET-20). |
| SP-WT-83 | The default branch prefix is `cogwork`, and the example is "cogwork/add-search" (t3code: `t3`, "t3/add-search"). | Product name. Accepted with the prototype (SP-Q310). |
| SP-WT-84 | "Delete settled worktrees" and "Keep worktrees with local changes" always show. In t3code each needs a capability of the server. The notices "Update the selected machines…" do not exist. | Cogwork has one machine and one version. |
| SP-WT-85 | The reset button shows when the file of the level has the key. t3code shows it when the value is not the default. | A reset removes the key (SET-10). |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Automatic worktree cleanup (Inherit, Off, Custom) | Reject | Replaced by one setting for each rule (SP-WT-73). |
| Notices "Update the selected machines to configure project worktree cleanup." and "Update the selected environments to use storage cleanup, or choose a machine that supports it." | Reject | Remote is out of scope. |
| The machine name before each "Last run" text, and the line "Machine" of a result | Reject | Cogwork has one machine. |
| Fast worktree checkout (a Labs switch) | Defer | GI-08 note: Later. |
| Maintenance › "Delete old browser artifacts", "Delete old rotated logs" | Defer | The built-in browser is Later; ST-15. |
| Maintenance › "Diagnostics" ("View diagnostics") | Defer | ST-16 |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q307 | Which words name the "merged or closed" rule? | Title "Delete merged or closed worktrees". Description "Remove worktrees whose pull request is closed, or is merged with its commits included in the default branch." |
| SP-Q308 | Where do "Delete now" and "Last run" go in "Cleanup"? Do they show when a Project is selected? | After the three main rules and before "Advanced". They show and work at each level. "Delete now" runs the rules of the machine and of each Project. |
| SP-Q309 | What is the example in the placeholder of "Branch naming instructions"? | The t3code text, not changed: "Use julius/ followed by the issue ID and a short description." |
| SP-Q310 | Is the default branch prefix `cogwork`? | Yes. |

SP-Q311 (rows for the cleanup of Scratch folders and for the sparse pattern file) is not accepted. GC-33 and PF-05 make the two things part of the first build, and the prototype has no row for them. See SP-WT-89, SP-WT-90, SP-WT-97 and SP-WT-98 in the audit additions.
