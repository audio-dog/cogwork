# Settings pages catalog: Projects, the notes: part 2 of 2

Part of [Settings pages catalog: Projects, the notes](./settings-pages-catalog-projects-notes.md).

## Accepted with the prototype

| ID        | Question                                                                                                      | Answer (what the prototype does)                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| SP-Q220   | Worktree layout: a badge with a button "Approve" or "Revoke" (form A), or a switch for each command (form B)? | SP-D17: the badge and the button (SP-PR-159 to SP-PR-162). The form "Switch" is rejected.                                                          |
| SP-Q221   | If form B wins: are the words "Turn on the {kind} command" correct?                                           | Gone: SP-D17. Form B did not win.                                                                                                                  |
| SP-Q222   | Does each command row say what occurs when the command is off (PF-15)?                                        | SP-D17: no. The accepted form has no such text (SP-PR-169). The behaviour of PF-11 and PF-15 is a row for the build (SP-PR-221, SP-PR-270).        |
| SP-Q223   | Does the prompt keep the button "Approve and continue"?                                                       | SP-D17: yes. The prompt has the t3code words (SP-PR-174 to SP-PR-180).                                                                             |
| SP-PR-247 | The name of the files: `.json` or `.jsonc`?                                                                   | `.jsonc`: `settings.jsonc`, `projects/<ProjectId>/settings.jsonc` and `.cogwork/settings.jsonc`. The maintainer decided it on 2026-12-17 on #1738. |
| SP-PR-249 | Is the list of actions a setting or a field of the Project record?                                            | A setting, a list (PF-10; ADR 0069 amends ADR 0062). The Project file and the `settings` Tool hold it as one key (SP-PR-61, SP-PR-207).            |
| —         | Which words does the page use for the two levels and for the reset?                                           | SP-D15: "Applying settings for", "All projects", "Reset to default", "Reset to inherited value". The page has no other word set.                   |
| —         | How does the page show a problem of a Settings file?                                                          | SP-D16: the banner (SP-FR-144) and the warning text at a definition row (SP-FR-146), plus the two kinds of row in "Actions" (SP-PR-86, SP-PR-88).  |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID        | Question                                                                                                                                                                    | What the prototype shows                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| SP-Q234   | What does "Open" of "Import projects and their threads" open?                                                                                                               | Nothing. Cogwork has no `/welcome` page in the prototype. |
| SP-PR-248 | "Archive" hides a Project from the Project pickers. Does the Project picker of Settings still list an archived Project, so that a person can open it and press "Unarchive"? | The prototype picker lists all Projects.                  |

The audit added three open questions in `settings-pages-catalog-projects-audit-additions.md`: SP-PR-278 (a Project file that does not parse: ignored, or last good values), SP-PR-279 (the Workflows in the confirmation of "Remove project") and SP-PR-280 (a Project that gets no worktree).
