# Settings pages catalog: Projects, the notes

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The item rows of the Projects page are in `settings-pages-catalog-projects.md` and the files that it names. What the build must also make is in `settings-pages-catalog-projects-build-notes.md`. The audit added more rows of each kind in `settings-pages-catalog-projects-audit-additions.md` (SP-PR-250 and after). The rejected form of "Worktree layout" is in the table "Rejected variants" of `settings-pages-catalog-projects-worktree-layout.md`.

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-PR-227 | The page has no section "Checkouts" and no "Grouping rule". | PJ-15 is Out. |
| SP-PR-228 | The words "this checkout" are "this project" in the import menu and in the row for a Project file that does not parse. "checkouts" is "repositories" in the text SP-PR-5. | Cogwork has no list of checkouts on this page. |
| SP-PR-229 | "this project's machine" and "this environment's machine" are "this machine" (the dialog "Add folder", the section text of "Worktree layout", the approval prompt). | Cogwork has one machine. |
| SP-PR-230 | The import row has no description, and it shows in the two states of the page. In t3code it is a strip that shows the label of the environment, only when one environment is selected. | Cogwork has one machine. |
| SP-PR-231 | The header row of "Repositories" has the title "Project folder". t3code shows the label of the environment. | Cogwork has one machine. |
| SP-PR-232 | Each Repository row has a switch "Ignore" (SP-PR-127). | PM-20, PF-08. t3code has only a field in the file. |
| SP-PR-233 | The dialog "Add folder" refuses a path inside the Project folder (SP-PR-145). | PM-19 |
| SP-PR-234 | The section "Actions" has one row for each key that the Project file cannot hold (SP-PR-88). | PF-16. t3code ignores the full file for one bad field. |
| SP-PR-235 | The badge "preview · desktop only" is "preview". The help of "Preview URL (optional)" is "Open this URL in your browser when this action runs." The switch "Open preview automatically when this action runs" is not there. | A2: the built-in browser is Later. The URL opens the browser of the system. |
| SP-PR-236 | The help of "Keybinding" does not have the sentence "Shortcuts are environment-wide." | Cogwork has one machine. |
| SP-PR-237 | No row shows a mark for the source of its value. "Actions", the ignore switch and the rows of "New threads" show only a reset button when the Project has its own value. | SP-D1 |
| SP-PR-238 | "Worktree layout" has no badge "Off" and no policy text. | ST-13 is Out. |
| SP-PR-239 | When the Project file gives an icon path and the person chose no icon, the description of "Project icon" is "{path} · .cogwork/settings.jsonc". | PF-19 |
| SP-PR-240 | The search of the icon dialog has the placeholder "Search all icons". t3code: "Search all Lucide icons". | Cogwork uses a different icon set. |
| SP-PR-241 | The confirmations (remove a Project, delete an action) are dialogs of the app. t3code uses a dialog of the system to remove a Project. | The words are the same. |
| SP-PR-242 | The page has a section "Files" with "Open" for the Project file and for the Project settings. t3code has no such rows. | SP-D4 |
| SP-PR-243 | Each text names the file `.cogwork/settings.jsonc` where t3code has `t3.json`. | The Project file of Cogwork (ADR 0050). |
| SP-PR-244 | "Model" in "New threads" uses the model picker of the Cogwork chat composer and the effort button. | SP-D6 |
| SP-PR-245 | "Workspace" in "New threads" has a reset button. t3code has none there. | Each setting row of the frame has a reset button. |
| SP-PR-246 | The Project picker of Settings has no part for environments, and "Pin" and "Archive" always show (t3code hides them for a person who cannot organize). | Cogwork has one machine and one person. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Section "Checkouts": "Grouping rule" and "Remove" of a checkout, with the toast "Could not save grouping rule" | Reject | PJ-15 |
| Actions: the row "Different actions across checkouts" | Reject | PJ-15 |
| Worktree layout: the badge "Off" and the policy text | Reject | ST-13 |
| Worktree layout: the second line "{environment} · {folder}" for a Project with more than one checkout | Reject | PJ-15 |
| Worktree layout: "This connection cannot approve commands. Use a client that can use the terminal." | Reject | Multi-user and remote are out of scope. |
| "This connection cannot change this project.", "Shared settings require permission to change every checkout in this group.", "This connection cannot change project actions.", "This connection cannot change keyboard shortcuts.", "This connection cannot browse folders. Enter an absolute path." | Reject | Multi-user and remote are out of scope. |
| Danger: "Remove checkout" and "Remove this project everywhere" with the button "Remove all entries" | Reject | Remote is out of scope. |
| "Show all environments" and the message of a scope that is not available | Reject | Remote is out of scope. |
| The empty state "This checkout is no longer available in the selected project and environment." | Reject | PJ-15, remote. |
| Actions: the switch "Open preview automatically when this action runs" | Defer | A2. The built-in browser is Later. |
| The reset button of "Name" for a scratch Project (aria label "Reset project name to default"), and the rule that "Repositories" and "Worktree layout" do not show for a scratch Project | Reject | PM-13: Cogwork has no hidden Project for a thread with no Project, so Settings never shows a scratch Project. |
| The cleanup override of a Project | — | PF-06. It is on the Worktrees page, in a different catalog file. |
| "Permissions" and "Fallback model" in "New threads" of a Project | — | They are on the Threads page (SP-TH-16, SP-TH-26), as in t3code. |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q224 | What is the label of the ignore switch, and where does its source mark go? | A small label "Ignore" at the left of the switch. The source mark is gone (SP-D1). The reset button is after the name and the badge of the Repository. |
| SP-Q225 | Where is a change of the ignore switch stored? | For the Project, in the settings of the Project. The machine level never has a value, because the section shows only with a Project selected. |
| SP-Q226 | Does the Project folder show as a Repository row with an ignore switch? | No. It is the header row "Project folder", with "Add folder". |
| SP-Q227 | What is the title of the header row of "Repositories"? | "Project folder". |
| SP-Q228 | The row for a key that the Project file cannot hold: the words, and one row for each key or one for all? | One row for each key: ".cogwork/settings.jsonc cannot hold `{key}`" / "Cogwork ignores this key. The other keys of the file apply." |
| SP-Q229 | Are the rows about the Project file in the correct place? | In the section "Actions", after the list. |
| SP-Q230 | Do the texts use the file name or the words "Project file"? | The file name `.cogwork/settings.jsonc` where t3code has `t3.json`. The row in "Files" and "Workspace" on the Threads page say "Project file". |
| SP-Q231 | Does the Actions row show a source mark? | Gone: SP-D1. The row has only the reset button. |
| SP-Q232 | Do the badge "preview" and the field "Preview URL (optional)" stay while the built-in browser is Later? | They stay. The switch for the automatic open is gone. |
| SP-Q233 | How does "Project icon" show that the icon comes from the Project file? | The description is "{path} · .cogwork/settings.jsonc". |
| SP-Q236 | What are the words of the refusal of a path inside the Project folder? | "An External folder cannot be inside the Project folder." |
| SP-Q220 | Worktree layout: a badge with a button "Approve" or "Revoke" (form A), or a switch for each command (form B)? | SP-D17: the badge and the button (SP-PR-159 to SP-PR-162). The form "Switch" is rejected. |
| SP-Q221 | If form B wins: are the words "Turn on the {kind} command" correct? | Gone: SP-D17. Form B did not win. |
| SP-Q222 | Does each command row say what occurs when the command is off (PF-15)? | SP-D17: no. The accepted form has no such text (SP-PR-169). The behaviour of PF-11 and PF-15 is a row for the build (SP-PR-221, SP-PR-270). |
| SP-Q223 | Does the prompt keep the button "Approve and continue"? | SP-D17: yes. The prompt has the t3code words (SP-PR-174 to SP-PR-180). |
| SP-PR-247 | The name of the files: `.json` or `.jsonc`? | `.jsonc`: `settings.jsonc`, `projects/<ProjectId>/settings.jsonc` and `.cogwork/settings.jsonc`. The maintainer decided it on 2026-12-17 on #1738. |
| SP-PR-249 | Is the list of actions a setting or a field of the Project record? | A setting, a list (PF-10; ADR 0069 amends ADR 0062). The Project file and the `settings` Tool hold it as one key (SP-PR-61, SP-PR-207). |
| — | Which words does the page use for the two levels and for the reset? | SP-D15: "Applying settings for", "All projects", "Reset to default", "Reset to inherited value". The page has no other word set. |
| — | How does the page show a problem of a Settings file? | SP-D16: the banner (SP-FR-144) and the warning text at a definition row (SP-FR-146), plus the two kinds of row in "Actions" (SP-PR-86, SP-PR-88). |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-Q234 | What does "Open" of "Import projects and their threads" open? | Nothing. Cogwork has no `/welcome` page in the prototype. |
| SP-PR-248 | "Archive" hides a Project from the Project pickers. Does the Project picker of Settings still list an archived Project, so that a person can open it and press "Unarchive"? | The prototype picker lists all Projects. |

The audit added three open questions in `settings-pages-catalog-projects-audit-additions.md`: SP-PR-278 (a Project file that does not parse: ignored, or last good values), SP-PR-279 (the Workflows in the confirmation of "Remove project") and SP-PR-280 (a Project that gets no worktree).
