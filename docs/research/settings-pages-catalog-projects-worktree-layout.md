# Settings pages catalog: Projects, the section "Worktree layout" and the approval prompt

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

`settings-pages-catalog-projects.md` explains the columns.

A Project file can declare two **worktree layout commands**: a "create" command that runs when a worktree thread starts and when its folder is restored, and a "remove" command that runs when the worktree of a thread is removed. The commands run on the machine of the person with the permissions of the person, outside any agent sandbox. So a person must permit each command, and the permission is for the exact text of the command (GI-10, PF-11, PF-12).

**One form (SP-D17, 2026-12-18).** Each command row has a badge ("Approved" or "Needs approval") and one button ("Approve" or "Revoke"), as in t3code. The form with one switch for each command is rejected: its rows are in "Rejected variants" at the end of this file, and the code no longer has it. The records PF-11 to PF-15 and ADR 0050 say "turn on" for the same act: the words on the screen are "approve" (SP-D17).

Shared parts: a section is SP-FR-76 and SP-FR-77, a row is SP-FR-84 to SP-FR-93, and a jump from the search is SP-FR-58 to SP-FR-61.

`S/` = `.repos/t3code/apps/web/src/components/settings/`. Prototype files: `projects-worktree-layout` = `settings-prototype-page-projects-worktree-layout.tsx`, `projects-state` = `settings-prototype-page-projects-state.ts`.

## Projects

### Worktree layout

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-151 | Section heading | "Worktree layout" | — | not a setting | GI-10 | `S/ProjectWorktreeLayoutSettings.tsx:30-194` (projects-worktree-layout) | W |
| SP-PR-152 | When the section shows | none | Only when a Project is selected and its Project file declares one command or more. If not, the full section is not there, with its heading. A Project that declares one command has one row. Fixtures: cogwork declares two, billing-api declares "create" only, docs-site declares none. | not a setting | GI-10, PF-11 | `S/ProjectWorktreeLayoutSettings.tsx:92-93` (projects-worktree-layout) | W |
| SP-PR-153 | Prototype control: the load error button, in a line at the top of the section box | "Prototype: show the load error" | A very small outline button at the right end of the line, before SP-PR-154. A click shows the load error row (SP-PR-170) in place of the section text and the command rows. Before the form "Switch" was removed, this place had a toggle group for the form. Not part of the product. | not a setting | — | Cogwork | W |
| SP-PR-154 | Prototype control: the prompt button, after SP-PR-153 | "Prototype: show the prompt" | A very small outline button. It opens the approval prompt (SP-PR-173), also while the load error row shows. In the product the prompt opens by itself (SP-PR-173). Not part of the product. | not a setting | PF-14 | Cogwork | W |
| SP-PR-155 | Section text, above the rows | "This project's `.cogwork/settings.jsonc` sets up worktree threads with its own commands. They run on this machine with your permissions, and only as approved here: a command whose text changes needs approval again." (the file name in a code font) | Very small, muted, with the padding of a row. It is the first line inside the bordered group. | not a setting | GI-10, PF-14 | `S/ProjectWorktreeLayoutSettings.tsx:121-125` (projects-worktree-layout) | W |
| SP-PR-157 | Row "Create command" | Title: "Create command". Description: "Runs when a worktree thread starts, and when its folder is restored" (no full stop). | It shows only when the Project file declares the create command. The command text is below the description (SP-PR-163). A search target. | not a setting: the text is in the Project file, and the permission is a record of the app for this Project and this exact text | GI-10, PF-11 | `S/ProjectWorktreeLayoutSettings.tsx:24-27`, `:133-181` (projects-worktree-layout) | W |
| SP-PR-158 | Row "Remove command" | Title: "Remove command". Description: "Runs when a thread's worktree is removed" (no full stop). | It shows only when the Project file declares the remove command. It is after the create row. A search target. | as SP-PR-157 | GI-10, PF-11 | same | W |
| SP-PR-159 | Badge "Approved", after the row title | "Approved" | An outline badge in the success colour. It shows when the stored permission is for the exact text that the file has now. | as SP-PR-157 | GI-10, PF-12, SP-D17 | same | W |
| SP-PR-160 | Badge "Needs approval", after the row title | "Needs approval" | An outline badge in the warning colour. It shows when the command has no permission, or when its text is not the text that was approved. | as SP-PR-157 | GI-10, PF-12, SP-D17 | same | W |
| SP-PR-161 | Button "Approve" | "Approve". Aria label: "Approve the create command" or "Approve the remove command". | A very small outline button at the right of the row. It shows when the command is not approved. A click stores the permission for the text on the screen. No confirmation. | as SP-PR-157 | GI-10, PF-11, PF-12, SP-D17 | same | W |
| SP-PR-162 | Button "Revoke" | "Revoke". Aria label: "Revoke approval of the create command" or "Revoke approval of the remove command". | A very small ghost button in the same place. It shows when the command is approved. A click removes the permission. No confirmation. | as SP-PR-157 | GI-10, PF-11, SP-D17 | same | W |
| SP-PR-163 | The command text, below each row | The exact text of the command from the Project file | A box with a border and a light muted background. A code font, very small. Long lines wrap at any character and the line breaks of the command stay. The box is 48 high (12rem) at most and scrolls. A person cannot edit it. | not a setting: the Project file | GI-10, PF-12 | `S/ProjectWorktreeLayoutSettings.tsx:133-181` (projects-worktree-layout) | W |
| SP-PR-164 | The permission is for the exact text | none | A command is "Approved" only while the stored text is equal to the text of the Project file, character for character. When the text in the file changes, the command is "Needs approval" again, with no action of the person. The old permission does not apply to the new text. "Revoke" stores an empty text. | as SP-PR-157 | PF-11, PF-12, PF-14 | `S/ProjectWorktreeLayoutSettings.tsx:95` (projects-state) | W; S for the change of the file: the fixture text does not change. |
| SP-PR-169 | No text for what occurs while a command is not approved | none | No row says it (SP-Q222). PF-11 and PF-15 give the behaviour: with no approved create command, Cogwork makes no worktree folder and a Work item waits (a Work item is a unit of work that Cogwork runs with no person present); with no approved remove command, Cogwork removes the worktrees itself. | not a setting | PF-11, PF-15, SP-D17 | t3code | W |
| SP-PR-170 | Row for a load error | Title: "Could not load the worktree layout commands". Description: ".cogwork/settings.jsonc: the file could not be read." (t3code shows the error text there). | It replaces the section text and the command rows. The row has no badge and no command text. In the prototype only SP-PR-153 shows it. In the product it shows when the commands cannot be read. | not a setting | GI-10 | `S/ProjectWorktreeLayoutSettings.tsx:77-91` (projects-worktree-layout) | S |
| SP-PR-171 | Button "Retry" of the load error row | "Retry" | A very small outline button. In the prototype it hides the load error row, and the section text and the command rows show again. In the product it reads the commands again. | not a setting | GI-10 | same | S |
| SP-PR-172 | The commands and permissions at the start (a fixture) | cogwork "create", three lines: `git worktree add "$COGWORK_WORKTREE_PATH" -b "$COGWORK_BRANCH" "$COGWORK_BASE_REF"`, then `cp .env.local "$COGWORK_WORKTREE_PATH/.env.local"`, then `pnpm --dir "$COGWORK_WORKTREE_PATH" install --frozen-lockfile`. Not permitted. cogwork "remove": `git worktree remove --force "$COGWORK_WORKTREE_PATH"`, permitted. billing-api "create": `./scripts/new-worktree.sh "$COGWORK_WORKTREE_PATH" "$COGWORK_BRANCH"`, not permitted. | The commands use the variables `$COGWORK_WORKTREE_PATH`, `$COGWORK_BRANCH`, `$COGWORK_BASE_REF` (PF-18: the variables of t3code with the prefix `COGWORK_`). The commands are a fixture of the page: they do not change when the Project file of the prototype is broken or removed (SP-PR-262). | not a setting: fixture | GI-10, PF-18 | Cogwork (projects-state) | S |

### The approval prompt

The prompt is not a part of the Settings page. In the product it is mounted at the root of the app.

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-PR-173 | The prompt, and when it opens | none | An alert dialog of the app, `2xl` wide at most. In the product it opens when a person starts a worktree thread in a Project and a command that the start needs has no permission for its text now: the first time, and after each change of the text. In the prototype only SP-PR-154 opens it. | not a setting | PF-14, GI-10 | `WorktreeLayoutApprovalDialogHost.tsx:27-85` (projects-worktree-layout) | W as a dialog; S for the trigger. |
| SP-PR-174 | Title | "Let this project run its worktree commands?" | — | not a setting | PF-14 | same | W |
| SP-PR-175 | Description | "{Project name} sets up worktree threads with its own commands from `.cogwork/settings.jsonc`. They run on this machine with your permissions, outside any agent sandbox. You are asked again whenever their text changes." (the file name in a code font) | The Project name is the name from the Project picker. | not a setting | PF-14 | same | W |
| SP-PR-176 | Label of one command block | "Runs when a worktree thread starts, and when its folder is restored" (create). "Runs when a thread's worktree is removed" (remove). | Very small, muted, above the command text. One block for each command of the request, the create command first. The blocks align to the left. | not a setting | PF-14 | `WorktreeLayoutApprovalDialogHost.tsx:21-24` (projects-worktree-layout) | W |
| SP-PR-177 | Command text of one block | The exact text of the command | The same box as SP-PR-163: a code font, wraps, 12rem high at most, scrolls. | not a setting | PF-14, PF-12 | same | W |
| SP-PR-178 | Which commands the prompt shows | none | The commands of the Project that have no permission. One request can show the two commands. The prototype shows all commands when each one has a permission: the product never opens the prompt in that case. | not a setting | PF-14, PF-11 | same | W |
| SP-PR-179 | Button "Cancel" | "Cancel" | Outline. It closes the prompt and gives no permission: the answer to the request is "no". Escape does the same. | not a setting | PF-14 | same | W |
| SP-PR-180 | Button "Approve and continue" | "Approve and continue" | The primary button. It stores the permission for each command that the prompt shows, for the text on the screen, and closes the prompt. The rows of the section then show "Approved". In the product the start of the thread continues. The words are the t3code words (SP-Q223). | the permission records (SP-PR-157) | PF-14, PF-12, SP-D17 | same | W; S for "continue". |

## Rejected variants

The form "Switch" (form B of the first catalog) had these rows. The maintainer rejected it on 2026-12-18. The build does not make them. The IDs are not used again.

| Variant | What it was | Rejected by |
| --- | --- | --- |
| SP-PR-156, section text of the form "Switch" | "This project's `.cogwork/settings.jsonc` sets up worktree threads with its own commands. They run on this machine with your permissions, and only when turned on here: a command whose text changes is off until you turn it on again." | SP-D17 |
| SP-PR-165, rows with no badge | The title of a row was only "Create command" or "Remove command". | SP-D17 |
| SP-PR-166, switch of a command row | Aria label "Turn on the create command" or "Turn on the remove command". On = the command is permitted for the text on the screen. No confirmation. | SP-D17 |
| SP-PR-167, status line of "Create command" | "Off: Cogwork makes no worktree folder, and a Work item waits." Below the description while the switch was off. | SP-D17 |
| SP-PR-168, status line of "Remove command" | "Off: Cogwork removes the worktrees itself." | SP-D17 |
| SP-PR-181, the prompt in the form "Switch" | The prompt had the same words in the two forms. | SP-D17 |
| The toggle group of SP-PR-153 | Badge "Prototype option" and the items "Badge and button (t3code)", "Switch (ticket)", "Load error", aria label "Form of the command rows". | SP-D17 |
