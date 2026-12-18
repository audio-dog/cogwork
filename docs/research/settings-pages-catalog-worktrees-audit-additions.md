# Settings pages catalog: Worktrees, audit additions

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Worktrees](./settings-pages-catalog-worktrees.md). An independent audit of 2026-12-18 compared the catalog with the code, with the survey of t3code, and with the Git decisions (GC-…) and the Project file decisions (PF-…). These rows continue the tables of the other files of the part.

## Worktrees

### Cleanup: rows that the audit added

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-WT-86 | The four fixture results of "Last run", in this order | 1: title "ts-settings-search", reason "The pull request is merged.", Project "~/sites/cogwork", Folder "~/.cogwork/worktrees/cogwork/ts-settings-search", Thread "Add search to the Settings pages", size "812 MB". 2: "ts-invoice-rounding", "The thread was inactive for 30 days.", "~/work/billing-api", "~/.cogwork/worktrees/billing-api/ts-invoice-rounding", "Fix the invoice rounding", "498 MB". 3: "ts-nav-redesign", "The worktree has uncommitted changes.", "~/sites/docs-site", "~/.cogwork/worktrees/docs-site/ts-nav-redesign", "Redesign the docs navigation", "236 MB". 4: "ts-flaky-test", "The folder is in use by another process.", "~/sites/cogwork", "~/.cogwork/worktrees/cogwork/ts-flaky-test", "Find the flaky daemon test", no size. | Results 1 and 2 are "removed", 3 is "kept", 4 is "failed". A kept result shows its size. A result row has no label and no icon for its outcome, as in t3code: a person reads the outcome from the reason, from the red colour of a failed reason, and from the summary of the fold line. | not a setting: the report | GI-09 | `settings/StorageSettings.tsx:307-436` (`worktrees-cleanup.tsx` `initialCleanupReport`) | S (fixture) |
| SP-WT-87 | Problem state of "Delete inactive worktrees", from the prototype bar | Banner line and row line: `"30" is not valid. Expected null or a number from 1 to 3650. The value is ignored.` | The item "settings.jsonc has bad values and an unknown key" of the prototype bar puts the text `"30"` in the machine file for `worktrees.cleanup.afterDays`. A text is not a number, so the value is ignored and the row shows the default, 30 days, with the warning line (SP-FR-146) and a reset button. It is not there at the start. | `worktrees.cleanup.afterDays` | SET-08, SP-D16 | Cogwork (`settings-prototype-data.ts` `badMachineEntries`) | W |
| SP-WT-88 | Keyboard and focus of the fold line "Last run" | none | The line is a button over the full width. With the keyboard focus it shows a ring of 2 px inside its edge. A search jump to "Last run" gives the focus to the block of the fold and opens it. A click on "Delete now" does not change the open or closed state of the fold. The arrow has no motion when the system asks for less motion. | not a setting: view state | GI-09, SET-09 | `settings/FoldedSettingsSection.tsx` (`worktrees-cleanup.tsx` `LastRunFold`) | W |

## The build must also make (not in the prototype)

| ID | What | Why it is not in the prototype | Source |
| --- | --- | --- | --- |
| SP-WT-89 | The settings for the cleanup of Scratch folders. GC-33: they are settings, and they are off by default; the two default rules apply to worktree folders only. The build needs a Setting definition for each one (key, default off, scope). The place of the rows is SP-WT-97. A removal of a Scratch folder cannot be undone, so a row must say so. | t3code has no row on the Worktrees page, so the prototype has none. | GC-33; survey ("Could not confirm") |
| SP-WT-90 | The sparse pattern file of a Project. PF-05: it is a field of the Project file in the first build. The build needs a Setting definition for it (key, scope "Project file"), its effect on a new worktree, and the problem display when the path is bad. If it gets a row is SP-WT-98. | t3code has no row, so the prototype has none. | PF-05; survey page 4 |
| SP-WT-91 | A worktree folder can serve many threads (GC-03). Cleanup removes it only when the rule is true for each thread that points at it. The "kept" result of the report must give that reason. | Engine behaviour; one fixture reason for "kept". | GC-32, GC-03 |
| SP-WT-92 | After cleanup removed a folder, the next turn of a thread makes it again from its local branch. The texts "Branches and thread history are kept." depend on this. When the branch is gone, the thread shows the setup card with the failure. | Engine behaviour. | GC-16, GC-06 |
| SP-WT-93 | Cleanup also removes the checkpoints of a deleted thread. The build must decide if "recovered" and the results of "Last run" count them. | Engine behaviour. | GC-34 |
| SP-WT-94 | "Start from remote": Cogwork fetches first; in each Repository the base is the base branch of the thread when the Repository has it, and the default branch if not. The setting applies to a chat thread and to a Run. | Values only. | GC-13 |
| SP-WT-95 | The three "Branches" settings apply to a chat thread only. The branch of a Run gets its name from the link key of the Work item. The build must decide if the section says so. A name that is in use gets a number. | Values only. | GC-14 |
| SP-WT-96 | "Delete now" while an automatic cleanup runs: the button must show the busy state of SP-WT-61, and the report must update when that run ends. | The prototype has no daemon. | GC-31 |

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-WT-100 | The settings `worktrees.startFromRemote` and the three "Branches" settings can come from the Project file in the prototype. In t3code only the submodule mode and the default mode of a thread can. | The code permits each key that a Project can override. PF-05 does not list them: see SP-WT-101. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Environments › This app › "Local environment" | Reject | RM-10 |
| "Delete now" for browser artifacts and logs (the survey could not confirm that the t3code button deletes them) | Defer | The built-in browser is Later; ST-15. The Cogwork button runs the worktree rules only. |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-D15 | Which words name the two levels on this page? | Set A (the t3code words). |
| SP-D16 | How does a problem of a Settings file show on this page? | Display A: the banner at the top of the page and the warning line at the row (SP-WT-24, SP-WT-27, SP-WT-87). |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-WT-97 | Where are the rows for the cleanup of Scratch folders (GC-33), and which rules do they have? | No row. This replaces the first part of SP-Q311. |
| SP-WT-98 | Does the sparse pattern file (PF-05) get a row, on this page (near "Submodules") or on Projects, or is it only a key of the Project file? | No row. This replaces the second part of SP-Q311. |
| SP-WT-99 | Do the texts of the page say "worktree" or "worktree folder"? GC-07 gives the term "worktree folder", and GC-30 names the setting "Delete worktree folders with deleted threads". | The t3code words: "Delete worktrees with deleted threads", "Worktree location", "Delete inactive worktrees" and so on. |
| SP-WT-101 | Can the Project file hold `worktrees.startFromRemote`, `worktrees.branchNaming`, `worktrees.branchPrefix` and `worktrees.branchInstructions`? PF-05 lists the fields of the first build, and of this page it has only the submodule mode and the sparse pattern file. | Yes in the code, and the fixtures use it: the Project file of "cogwork" sets "Start from remote" to off and the naming to "Semantic prefix"; that of "billing-api" sets "Custom instructions". |
