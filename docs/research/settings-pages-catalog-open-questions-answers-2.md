# Settings pages catalog: the answers to the open questions (part 2)

Final. Wayfinder ticket [#1764](https://github.com/audio-dog/cogwork/issues/1764), 2026-12-18. [Part 1](./settings-pages-catalog-open-questions-answers.md) says how to read the tables.

## The questions that the maintainer answered

| ID | Question | Answer | Reason |
| --- | --- | --- | --- |
| QG-1 (SP-FR-256) | A value from the Project file looks the same as a default. Does a person need a sign that the Project file sets a value? | Yes. With a Project selected, a row whose value comes from the Project file shows the small muted text "Project file" after its title. No other source has a text: a default and a machine value show nothing, and a value of the Project in the app shows its reset button. It is plain text, with no icon, no tooltip and no popover. Decision SP-D19. | The maintainer: "just to show folks that the setting is coming from the project file". This keeps the part of PF-14 that says the row shows "Project file". It changes SP-D1 for this one source. The prototype has it on each row of the frame; a row that a page makes by hand needs it also (build row). |
| QG-2 (SP-TO-155, SP-Q320) | What does the Tools page show for an MCP server that needs an OAuth sign-in? | No "Sign in" button. The row stays in the group "Needs sign-in" with the text "Sign in from a thread when an agent uses this server." Decision SP-D20. | The maintainer accepted the proposal. The sign-in is in the thread: the Harness asks, and the thread shows the card "Sign in to {server}" (AQ-09, LP-264). The sign-in of t3code on this page needs the MCP gateway, which is Later (MS-09). This replaces the answer of SP-Q320. |
| QG-3 (SP-WT-99) | Do the texts say "worktree" or "worktree folder"? | The words of t3code: "Delete worktrees with deleted threads", "Delete inactive worktrees", "Worktree location". The UI does not say "worktree folder". Decision SP-D21. | The maintainer: "In the UI, I think we should just copy t3code's microcopy here." Rule R5 and LP-D4. **Worktree folder** (GC-07) stays the term of the glossary and of the documents; the name of the setting in GC-30 is not the text of its row. |

## The model picker

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-MP-71 | Does the writer model of Source control & issues get an effort control? | Yes. It shows beside the model picker while the separate writer model is on. | SP-D6. t3code `settings/SourceControlWritingSettings.tsx:590-610`. | Agent |
| SP-MP-47 | Does a pick in the effort menu close the menu? | Yes. | t3code `chat/TraitsPicker.tsx:449-454` (`closeOnClick`). | Agent |

## Projects

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-PR-278 | A Project file that does not parse: are its actions, icon and commands ignored, or do the last good values stay? | The last good values stay, for each thing the file holds: the settings keys, the actions that it offers, the icon path and the two commands. The banner says so. The row of the section "Actions" changes its words to those of the banner: it does not say "ignored". An approval of a command stays for the last good text. | PF-16: a file that does not parse follows SET-24. The t3code words describe t3code, which drops the full file. | Agent |
| SP-PR-279 | Does the confirmation of "Remove project" name the Workflows? | Yes. When a Workflow lists the Project, the confirmation has one more line with the count and the names of those Workflows. | PM-12. A person must see what a removal changes before it occurs. | Agent |
| SP-PR-280 | Does the page say when a Project gets no worktree? | Yes. For a Project with no Repository (PM-21), and for a Project folder that is inside a Repository and is not its root (PM-10), the option "New worktree" of the row "Workspace" is disabled, with the reason as its description. | PM-10, PM-21. A control that cannot work says why. | Agent |
| SP-Q234 | What does "Open" of "Import projects and their threads" open? | The import of Projects and threads (PJ-12, A4: the history of Claude Code and of Codex). Its UI has no prototype. The map holds it in "Not yet specified". | The question is about a surface that this prototype did not make. | Deferred |
| SP-PR-248 | Does the Project picker of Settings list an archived Project? | Yes. See SP-FR-257 in part 1. | t3code `settings/SettingsScopeSentence.tsx:646-647`. | Agent |
| SP-PR-276 | The page says "Approve" and "Revoke". PF-11 to PF-15 say "turn on". | The words of the page are "Approve" and "Revoke", with the badges "Approved" and "Needs approval", and the prompt button "Approve and continue" (SP-D17). "On" in PF-11 to PF-15 is the same state as "Approved". | SP-D17. The words of a decision table are not the words of the UI. | Agent |

## Which keys the Project file can hold

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-SC-115, SP-WT-101, SP-TH-118 | Can the Project file hold the settings of Source control & issues, the branch settings of Worktrees, and the Threads settings? | No. In the first build the Project file holds only the things of PF-05: the default mode ("Workspace": Current checkout or New worktree), the submodule mode, the sparse pattern file, the ignore of a Repository, the icon path, the actions that the file offers, and the two custom worktree commands. Each other setting that a Project can override has the scope `machine+Project`. A key of the Project file that is not in this list shows as "cannot hold" (PF-16). | PF-05, with **The ask bounds the design**: "A later setting needs only a change of the Scopes of its definition." The prototype accepts more keys, and its fixtures for "Start from remote" and the branch naming in a Project file are wrong. | Agent |
| SP-WT-98 | Does the sparse pattern file get a row? | No row. It is a key of the Project file only, with the mark "file only" (ADR 0062). Its description in the JSON Schema is its documentation. | PF-05. t3code has no row. | Agent |

## Source control & issues

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-SC-116 | Where are the GitHub switch "Offer when adding or publishing a project", the on or off value of a host, and the picked login? | They are settings for the machine. The two of a host have the host in the key (for example `sourceControl.hosts.<host>.enabled`, `sourceControl.hosts.<host>.login`). The token is in the Credential store. | ADR 0062: a secret is not a setting, and these three are not secrets. Each has a default and a reset. | Agent |

## Tools

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-Q324 | What is the key of a setting with an identity? | `<family>.<identity>.<field>`: the first dot and the last dot give the three parts, so the identity can hold a dot or a slash. For a server: `mcp.servers.<name>.enabled`. One Setting definition describes the family, and the daemon gives one value for each thing that exists. | The settings files prototype ran this form for `repository.<path>.ignored` ([#1738](https://github.com/audio-dog/cogwork/issues/1738#issuecomment-7820668432)). The Harness page uses `harnesses.accounts.<id>.enabled`. | Agent |
| SP-TO-153 | Can a server exist for one Project only? | A server record is for the machine. "For one Project" (MS-02) is its switch: off for the machine, on for that Project. A server that an agent adds from a thread of a Project (MS-10b) is added this way. With "All projects" the row shows "Turned off"; with the Project selected its switch is on. | SET-06: the record is not a setting, and the switch is a setting for the machine and for a Project. **Complexity is earned by depth:** a second list for each Project gives no new ability. This is an inference. | Agent |
| SP-TO-154 | Where does a person see or change the plugins of a Harness (MS-05)? | Nowhere in Cogwork. A plugin of a Harness loads from the configuration of that Harness, and its Skills show in the `/` menu. Settings has no row for plugins. | t3code: "Claude plugins and Cursor plugins load from the config of the provider. t3code does not manage them" (the feature inventory); no plugin UI and no plugin setting in the source. MS-05 In is this behaviour. | Agent |

## Worktrees

| ID | Question | Answer | Source | Who |
| --- | --- | --- | --- | --- |
| SP-WT-97 | Where are the cleanup rows of Scratch folders, and which rules? | Two rows in "Cleanup", below the rules of worktree folders, with a small heading "Scratch folders": "Delete inactive scratch folders" (a number of days) and "Delete settled scratch folders" (a number of days). The two are off by default. Each is a setting for the machine, and a Project cannot override it, because a Scratch folder has no Project. Each description ends "Scratch files are not in Git, so deleted files cannot be recovered." A Scratch folder with a Git repository inside, or with an active turn, Run or terminal, stays. | GC-33: the rules of Scratch folders are their own settings, off by default. t3code applies its "inactive" and "settled" rules to scratch folders (`docs/user/project-settings.md:44`, `storageCleanup.ts:1652-1657`); the merge rule needs Git. GC-30: a delete of a thread does not remove a Scratch folder, so there is no third row. The titles are an inference. | Agent |
