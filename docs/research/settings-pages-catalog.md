# Settings pages catalog

Date: 2026-12-18. Wayfinder ticket [#1739](https://github.com/audio-dog/cogwork/issues/1739). This branch is not for merge.

**Question:** What must the build make, so that the Settings pages are the same as the prototype that the maintainer accepted?

**State: final.** The maintainer reviewed the prototype in the running app in two rounds and accepted it on 2026-12-18. Six agents wrote the rows from the code. Five other agents then checked each part against the code, against the survey of t3code and against the decisions, and added what was missing.

**The primary source is the prototype:** branch `prototype/1739-settings-pages`, route `/settings-prototype`, files `apps/desktop/src/renderer/src/components/settings-prototype*` and `store/settings-prototype.ts`. The Settings icon of the chat home prototype (`/layout-prototype`) opens it. When a row and the code are different, the code is right, unless the row says that a decision wins.

## How to use the catalog

- **A build ticket cites the rows that it makes,** together with the feature IDs: `Serves: ST-01, SP-FR-39 to SP-FR-63`. Each row of the catalog must be in one build ticket. A row that no ticket cites is a feature that the build loses.
- **Each part has five kinds of row.** The item rows say what a person sees and does. "The build must also make" has what the prototype does not have and the product needs: do not skip it. "Different from t3code, on purpose" stops a later agent from a "correction" back to t3code. "Left out" has what must not be built now. "Accepted with the prototype" has each earlier question and its answer.
- **State W** means that the item works in the prototype. **State S** means that the control is there with no real effect: the row says what the build must make real.
- **A setting has a scope:** `machine`, `machine+Project` (a Project can override it), or `machine+Project+Project file` (the Project file `.cogwork/settings.jsonc` can hold it also).
- **Words.** The exact words of each item are in its row. The model is t3code (rule R5 of the feature decisions), with "Cogwork" for "T3 Code", "account" for "provider instance", and the Project file for `t3.json`.

## Decisions of the maintainer

| ID | Decision |
| --- | --- |
| SP-D1 | A row shows no mark for the source of its value, and no view of the chain of sources. A row shows that a Project has its own value only with its reset button. This changes ADR 0062. |
| SP-D2 | The Keybindings page starts with "Applying settings for" and the Project picker. The choice of a Project changes nothing on that page: keybindings are for the machine. |
| SP-D3 | TanStack Hotkeys is the library for keybindings and hotkeys. Cogwork uses its lower layer: key text, display, recorder, match. |
| SP-D4 | "Open settings file" is a row inside Settings (section "Files" on General and on Projects), not a button in a header. |
| SP-D5 | Each component comes from `@cogwork/ui`, used as the shadcn docs say: a `SelectItem` in a `SelectGroup`, a `DropdownMenuItem` in a `DropdownMenuGroup`. |
| SP-D6 | A model setting uses the model picker of the chat composer, and the effort control of t3code. |
| SP-D7 | The Permissions select has an icon, a label and a description line for each option. |
| SP-D8 | Settings takes the full window. The settings sidebar is in the place of the thread sidebar, with "Back to app" at its top. The main view has no header bar and no breadcrumb: a page starts with its title. |
| SP-D9 | A person can change the width of the settings sidebar. The width is the same as that of the chat sidebar. |
| SP-D10 | A file and a Skill in a prompt show with an icon: the icon of the file type, and one Skill icon. |
| SP-D11 | "Interface font" and "Prompt font" are two settings that always show. |
| SP-D12 | No obscured email. An account name shows as plain text. A secret stays a password field. |
| SP-D13 | `@cogwork/ui` has a Slider (the shadcn component). |
| SP-D14 | In Settings the left sidebar is always open and has no toggle. The right panel is not available. |
| SP-D15 | The words for the two levels are those of t3code: "Applying settings for", "All projects", "Reset to default", "Reset to inherited value". |
| SP-D16 | A problem of a Settings file shows as a banner at the top of the page, with warning text at the row. |
| SP-D17 | A custom worktree command of the Project file has a badge ("Approved", "Needs approval") and a button ("Approve", "Revoke"), as in t3code. It has no switch. |

SP-D19 to SP-D21 are below, in "The questions that were open". Each other question of the first pass has the answer "as the prototype does". It is in the table "Accepted with the prototype" of its part.

## Parts

2067 rows have an ID. The files of a part have its name as a prefix: `settings-pages-catalog-<part>*.md`.

| Prefix | Part | Rows | Files |
| --- | --- | --- | --- |
| `SP-FR-` | The frame: window, sidebar, search, page header, Project picker, row, controls, reset, read-only state, problems, words, data model | 261 | [frame-audit-additions](./settings-pages-catalog-frame-audit-additions.md), [frame-notes](./settings-pages-catalog-frame-notes.md), [frame-problems](./settings-pages-catalog-frame-problems.md), [frame-reset](./settings-pages-catalog-frame-reset.md), [frame-rows](./settings-pages-catalog-frame-rows.md), [frame-search](./settings-pages-catalog-frame-search.md), [frame-words](./settings-pages-catalog-frame-words.md), [frame](./settings-pages-catalog-frame.md) |
| — | Every Setting definition: key, control, default, scope (made by a script from the code) | 92 keys | [definitions-2](./settings-pages-catalog-definitions-2.md), [definitions](./settings-pages-catalog-definitions.md) |
| `SP-GE-` | General | 60 | [general-notes](./settings-pages-catalog-general-notes.md), [general](./settings-pages-catalog-general.md) |
| `SP-AP-` | Appearance | 227 | [appearance-custom-themes](./settings-pages-catalog-appearance-custom-themes.md), [appearance-decisions](./settings-pages-catalog-appearance-decisions.md), [appearance-interface](./settings-pages-catalog-appearance-interface.md), [appearance-sidebar-rows](./settings-pages-catalog-appearance-sidebar-rows.md), [appearance-themes](./settings-pages-catalog-appearance-themes.md), [appearance-typography](./settings-pages-catalog-appearance-typography.md), [appearance](./settings-pages-catalog-appearance.md) |
| `SP-CH, DI-` | Chat; Diffs & pull requests | 22 + 16 | [chat-diffs](./settings-pages-catalog-chat-diffs.md) |
| `SP-KB-` | Keybindings, the App commands, the rules that an action writes | 195 | [keybindings-audit-additions](./settings-pages-catalog-keybindings-audit-additions.md), [keybindings-build](./settings-pages-catalog-keybindings-build.md), [keybindings-commands](./settings-pages-catalog-keybindings-commands.md), [keybindings-decisions](./settings-pages-catalog-keybindings-decisions.md), [keybindings-file-rules](./settings-pages-catalog-keybindings-file-rules.md), [keybindings-new-row](./settings-pages-catalog-keybindings-new-row.md), [keybindings-rows](./settings-pages-catalog-keybindings-rows.md), [keybindings-when](./settings-pages-catalog-keybindings-when.md), [keybindings](./settings-pages-catalog-keybindings.md) |
| `SP-HA-` | Harnesses | 329 | [harnesses-add-dialog](./settings-pages-catalog-harnesses-add-dialog.md), [harnesses-audit-additions](./settings-pages-catalog-harnesses-audit-additions.md), [harnesses-decisions](./settings-pages-catalog-harnesses-decisions.md), [harnesses-editor](./settings-pages-catalog-harnesses-editor.md), [harnesses-list](./settings-pages-catalog-harnesses-list.md), [harnesses-models](./settings-pages-catalog-harnesses-models.md), [harnesses-notes](./settings-pages-catalog-harnesses-notes.md), [harnesses-runtime](./settings-pages-catalog-harnesses-runtime.md), [harnesses-sign-in](./settings-pages-catalog-harnesses-sign-in.md), [harnesses](./settings-pages-catalog-harnesses.md) |
| `SP-TO-` | Tools | 155 | [tools-build-notes](./settings-pages-catalog-tools-build-notes.md), [tools-found-in-your-agents](./settings-pages-catalog-tools-found-in-your-agents.md), [tools-server-dialog-validation](./settings-pages-catalog-tools-server-dialog-validation.md), [tools-server-dialog](./settings-pages-catalog-tools-server-dialog.md), [tools-server-row-actions](./settings-pages-catalog-tools-server-row-actions.md), [tools](./settings-pages-catalog-tools.md) |
| `SP-TH-` | Threads | 138 | [threads-audit-additions](./settings-pages-catalog-threads-audit-additions.md), [threads-auto-settle-text-generation](./settings-pages-catalog-threads-auto-settle-text-generation.md), [threads-notes](./settings-pages-catalog-threads-notes.md), [threads-snooze](./settings-pages-catalog-threads-snooze.md), [threads](./settings-pages-catalog-threads.md) |
| `SP-MP-` | The model picker and the effort control | 70 | [model-picker-audit-additions](./settings-pages-catalog-model-picker-audit-additions.md), [model-picker](./settings-pages-catalog-model-picker.md) |
| `SP-PR-` | Projects | 274 | [projects-action-editor](./settings-pages-catalog-projects-action-editor.md), [projects-actions](./settings-pages-catalog-projects-actions.md), [projects-audit-additions](./settings-pages-catalog-projects-audit-additions.md), [projects-build-notes](./settings-pages-catalog-projects-build-notes.md), [projects-files-danger](./settings-pages-catalog-projects-files-danger.md), [projects-icon-dialogs](./settings-pages-catalog-projects-icon-dialogs.md), [projects-notes](./settings-pages-catalog-projects-notes.md), [projects-repositories](./settings-pages-catalog-projects-repositories.md), [projects-worktree-layout](./settings-pages-catalog-projects-worktree-layout.md), [projects](./settings-pages-catalog-projects.md) |
| `SP-AR-` | Archive | 56 | [archive-notes](./settings-pages-catalog-archive-notes.md), [archive](./settings-pages-catalog-archive.md) |
| `SP-SC-` | Source control & issues | 129 | [source-control-audit-additions](./settings-pages-catalog-source-control-audit-additions.md), [source-control-build-notes](./settings-pages-catalog-source-control-build-notes.md), [source-control-commits-and-pull-requests](./settings-pages-catalog-source-control-commits-and-pull-requests.md), [source-control-github-host](./settings-pages-catalog-source-control-github-host.md), [source-control-issue-trackers](./settings-pages-catalog-source-control-issue-trackers.md), [source-control](./settings-pages-catalog-source-control.md) |
| `SP-WT-` | Worktrees | 101 | [worktrees-audit-additions](./settings-pages-catalog-worktrees-audit-additions.md), [worktrees-build-notes](./settings-pages-catalog-worktrees-build-notes.md), [worktrees-cleanup](./settings-pages-catalog-worktrees-cleanup.md), [worktrees](./settings-pages-catalog-worktrees.md) |
| `SP-AB-` | About | 34 | [about](./settings-pages-catalog-about.md) |

## The questions that were open

44 questions had no answer in the prototype. [Grill: the open questions of the Settings pages catalog](https://github.com/audio-dog/cogwork/issues/1764) answered each one: [the answers, part 1](./settings-pages-catalog-open-questions-answers.md) and [part 2](./settings-pages-catalog-open-questions-answers-2.md). An answer there has priority over the row of its question in a part. Two answers are "deferred": the search of community themes (the prototype of custom themes), and the import of Projects and threads.

Three more decisions of the maintainer came from that grill:

| ID | Decision |
| --- | --- |
| SP-D19 | With a Project selected, a row whose value comes from the Project file shows the small text "Project file" after its title. This changes SP-D1 for this one source. |
| SP-D20 | An MCP server that needs an OAuth sign-in has no "Sign in" button on the Tools page. Its row says "Sign in from a thread when an agent uses this server." |
| SP-D21 | The texts of the Worktrees page are those of t3code ("worktrees"). "Worktree folder" stays the term of the glossary. |

## Other files of this prototype

- `settings-pages-prototype-survey-*.md`: each row of the t3code Settings pages, with its feature ID and the proposal Add, Defer or Reject.
- `settings-pages-prototype-tanstack-hotkeys.md`: the assessment of the library for SP-D3, with the facts for the build.
- `settings-pages-prototype-pictures/`: pictures of the first pass, before the two reviews. They show the dialog layout and the source mark, which are gone.
- `packages/scenarios/src/settings-prototype.scenario.mjs`: a Scenario that opens each page in the built app.
